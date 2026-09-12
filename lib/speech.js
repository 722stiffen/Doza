// Speech-to-text wrapper with two backends:
//   1. `expo-speech-recognition` — on-device, native only (needs a dev build).
//   2. Wit.ai (Meta) — records with `expo-audio` and posts the clip to Wit's
//      speech endpoint. Works in Expo Go.
//
// The Wit fallback is used automatically whenever the native module is absent.
//
// Both backends end the capture on their own: when no voice has been heard for
// `silenceMs` the recorder stops and hands back whatever was transcribed. The
// caller never has to press a "Stop" button.

import { Platform } from 'react-native';
import {
  AudioModule,
  AudioQuality,
  IOSOutputFormat,
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
import { looksLikeJson } from './text';

const WIT_ENDPOINT = 'https://api.wit.ai/speech';
const WIT_VERSION = '20230215';

let native = null;
try {
  // eslint-disable-next-line global-require
  native = require('expo-speech-recognition').ExpoSpeechRecognitionModule ?? null;
} catch {
  native = null;
}

const witToken = process.env.EXPO_PUBLIC_WIT_TOKEN ?? '';

/**
 * Vocabulary handed to the recognizer so app-specific words are not mangled
 * into something the parser cannot use. Passed as `contextualStrings` on iOS
 * and as a biasing list on Android 13+.
 */
export const DOMAIN_VOCABULARY = [
  'Doza',
  'remind me',
  'task',
  'reminder',
  'event',
  'appointment',
  'shopping list',
  'shopping item',
  'note',
  'tomorrow',
  'tonight',
  'this weekend',
  'next week',
  'am',
  'pm',
];

// Wit.ai's /speech endpoint rejects the `audio/mp4` container that
// `RecordingPresets.HIGH_QUALITY` produces (`.m4a`). Record in a format it
// does accept instead: 16-bit PCM WAV on iOS, ADTS AAC on Android, WebM on
// web. `contentTypeFor` maps the resulting extension to a matching type.
const WIT_RECORDING_OPTIONS = {
  extension: Platform.OS === 'ios' ? '.wav' : Platform.OS === 'web' ? '.webm' : '.aac',
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 128000,
  // Metering drives the silence detector on the Wit path.
  isMeteringEnabled: true,
  android: {
    outputFormat: 'aac_adts',
    audioEncoder: 'aac',
  },
  ios: {
    outputFormat: IOSOutputFormat.LINEARPCM,
    audioQuality: AudioQuality.MAX,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: {
    mimeType: 'audio/webm',
    bitsPerSecond: 128000,
  },
};

/** Auto-stop tuning. */
export const SILENCE_MS = 2200; // quiet time after speech that ends the capture
export const START_GRACE_MS = 7000; // time allowed to begin speaking
export const MIN_MS = 2500; // shortest capture, so a mid-sentence pause can't cut it
export const MAX_MS = 60000; // hard ceiling on any single capture

export const nativeSpeechAvailable = Boolean(native);
export const witSpeechAvailable = Boolean(witToken);
export const speechAvailable = nativeSpeechAvailable || witSpeechAvailable;

export async function getSpeechPermission() {
  if (native) {
    try {
      const result = await native.getPermissionsAsync();
      return { granted: Boolean(result?.granted), reason: result?.granted ? null : 'denied' };
    } catch {
      return { granted: false, reason: 'unsupported' };
    }
  }
  try {
    const result = await getRecordingPermissionsAsync();
    return { granted: Boolean(result?.granted), reason: result?.granted ? null : 'denied' };
  } catch {
    return { granted: false, reason: 'unsupported' };
  }
}

export async function requestSpeechPermission() {
  if (native) {
    try {
      const result = await native.requestPermissionsAsync();
      return { granted: Boolean(result?.granted), reason: result?.granted ? null : 'denied' };
    } catch {
      return { granted: false, reason: 'unsupported' };
    }
  }
  try {
    const result = await requestRecordingPermissionsAsync();
    return { granted: Boolean(result?.granted), reason: result?.granted ? null : 'denied' };
  } catch {
    return { granted: false, reason: 'unsupported' };
  }
}

/**
 * Polls for the end of speech. Returns `markVoice()` so a backend can report
 * that it heard something, and `stop()` to release the timer.
 *
 * A capture ends when either:
 *   - the user spoke and then went quiet for `silenceMs`, or
 *   - the user never spoke and `startGraceMs` elapsed, or
 *   - `maxMs` elapsed no matter what.
 */
function createSilenceTracker({
  silenceMs = SILENCE_MS,
  startGraceMs = START_GRACE_MS,
  minMs = MIN_MS,
  maxMs = MAX_MS,
  readLevel,
  levelFloor = 0,
  onSilence,
} = {}) {
  const startedAt = Date.now();
  let lastVoiceAt = Date.now();
  let sawSpeech = false;
  let stopped = false;

  const markVoice = () => {
    sawSpeech = true;
    lastVoiceAt = Date.now();
  };

  const timer = setInterval(() => {
    if (stopped) return;

    // Backends that expose a live level (Wit/expo-audio) push it here.
    if (readLevel) {
      try {
        const level = readLevel();
        if (typeof level === 'number' && level >= levelFloor) markVoice();
      } catch {
        // Metering unavailable — the timers below still terminate the capture.
      }
    }

    const now = Date.now();

    if (now - startedAt >= maxMs) {
      stopped = true;
      clearInterval(timer);
      onSilence?.('timeout');
      return;
    }

    // Never end the capture on a short pause. People breathe mid-sentence, and
    // cutting them off there produces a fragment the transcriber cannot use —
    // which is what surfaced as a confusing error instead of a transcript.
    if (now - startedAt < minMs) return;

    const limit = sawSpeech ? silenceMs : startGraceMs;
    if (now - lastVoiceAt >= limit) {
      stopped = true;
      clearInterval(timer);
      onSilence?.(sawSpeech ? 'silence' : 'nospeech');
    }
  }, 200);

  return {
    markVoice,
    stop() {
      stopped = true;
      clearInterval(timer);
    },
  };
}

function contentTypeFor(uri) {
  const ext = String(uri ?? '').split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'wav':
      return 'audio/wav';
    case 'mp3':
      return 'audio/mpeg3';
    case 'ogg':
    case 'opus':
      return 'audio/ogg';
    case 'webm':
      return 'audio/webm';
    case 'caf':
      return 'audio/x-caf';
    case 'aac':
      return 'audio/aac';
    case 'mp4':
    case 'm4a':
      // Wit.ai rejects `audio/mp4`, so never advertise the ISO-BMFF container.
      // Fall back to WAV, which the endpoint accepts.
      return 'audio/wav';
    default:
      return 'audio/wav';
  }
}

// Wit.ai's /speech endpoint streams newline-delimited JSON (one partial
// result per line, ending with the final transcript) rather than a single
// JSON document, so `response.json()` fails and yields an empty transcript.
// Parse the last complete JSON line instead.
function parseWitResponse(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    // Not a single JSON document — fall through to line-by-line parsing.
  }

  const lines = text.split('\n');
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const line = lines[i].trim();
    if (!line) continue;
    try {
      const parsed = JSON.parse(line);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      // Skip partial or malformed lines.
    }
  }

  // Neither the whole body nor any line was JSON. Wit's /speech endpoint has
  // shipped both JSON-lines and plain-text responses depending on version, so
  // treat the raw body as the transcript rather than discarding it.
  return { text };
}

async function transcribeWithWit(uri) {
  const type = contentTypeFor(uri);
  const fileResponse = await fetch(uri);
  const fileBlob = await fileResponse.blob();
  if (!fileBlob || fileBlob.size === 0) {
    throw new Error(`Recording at ${uri} is empty (0 bytes).`);
  }
  // React Native sets the outgoing Content-Type from the Blob's own `type`
  // and ignores the header below, so re-wrap the clip with an explicit type.
  const body = new Blob([fileBlob], { type });
  const response = await fetch(`${WIT_ENDPOINT}?v=${WIT_VERSION}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${witToken}`,
      'Content-Type': type,
      Accept: 'application/json',
    },
    body,
  });
  const raw = await response.text().catch(() => '');
  const data = parseWitResponse(raw);
  if (!response.ok) {
    const message = data?.error ?? `Wit.ai transcription failed (${response.status}).`;
    throw new Error(message);
  }
  const text = String(data?.text ?? '').trim();

  // Last line of defence. If a JSON payload ever reaches this point it would
  // be handed to the intent parser as if the user had spoken it, and the blob
  // would come back as an event title. Reject it here instead.
  const isJsonPayload = (() => {
    if (!looksLikeJson(text)) return false;
    try {
      const parsed = JSON.parse(text);
      return Boolean(parsed) && typeof parsed === 'object';
    } catch {
      return false;
    }
  })();

  if (!text || isJsonPayload) {
    // Surface what Wit actually replied (status, content type, body snippet)
    // instead of a bare "empty transcript" so the cause is visible.
    const snippet = String(raw ?? '').slice(0, 300);
    const error = new Error(
      `Wit.ai returned no transcript (status ${response.status}, content-type ${response.headers.get(
        'content-type'
      )}, body: ${snippet || '<empty>'}, sent ${type}, ${fileBlob.size} bytes).`
    );
    error.raw = raw;
    throw error;
  }
  return text;
}

/** Best-effort read of a recorder's live input level, in dBFS. */
function readRecorderLevel(recorder) {
  if (!recorder) return undefined;
  try {
    const status =
      typeof recorder.getStatus === 'function' ? recorder.getStatus() : recorder.state;
    if (status && typeof status.metering === 'number') return status.metering;
  } catch {
    // getStatus is not available on this platform — try the direct properties.
  }
  try {
    const direct = recorder.currentMetering ?? recorder.metering;
    if (typeof direct === 'number') return direct;
  } catch {
    // Nothing else to try.
  }
  return undefined;
}

function startNativeSpeech({
  lang,
  onResult,
  onEnd,
  onError,
  silenceMs,
  startGraceMs,
  maxMs,
  contextualStrings,
}) {
  const subscriptions = [];
  let ended = false;
  let reason = null;
  let tracker = null;

  const listen = (name, handler) => {
    if (!handler) return;
    try {
      const subscription = native.addListener(name, handler);
      if (subscription?.remove) subscriptions.push(subscription);
    } catch {
      // Listener registration is best-effort.
    }
  };

  const teardown = () => {
    while (subscriptions.length) {
      const subscription = subscriptions.pop();
      try {
        subscription.remove();
      } catch {
        // Already removed.
      }
    }
  };

  const settle = () => {
    if (ended) return;
    ended = true;
    tracker?.stop();
    teardown();
    onEnd?.(reason ?? 'stop');
  };

  listen('result', (event) => {
    const transcript = event?.results?.[0]?.transcript ?? '';
    if (transcript) tracker?.markVoice();
    onResult?.(transcript, Boolean(event?.isFinal));
  });

  // `volumechange` reports the live input level; anything at or above 0 is
  // audible per the module docs, so it resets the silence countdown.
  listen('volumechange', (event) => {
    const value = Number(event?.value);
    if (Number.isFinite(value) && value >= 0) tracker?.markVoice();
  });

  listen('error', (event) => {
    ended = true;
    tracker?.stop();
    teardown();
    const error = new Error(event?.message ?? event?.error ?? 'Speech recognition failed.');
    error.code = event?.error ?? null;
    onError?.(error);
  });

  listen('end', () => settle());

  const stopWith = (nextReason) => {
    if (ended) return;
    reason = nextReason;
    try {
      if (nextReason === 'abort') native.abort();
      else native.stop();
    } catch {
      // The recognizer already stopped on its own.
      settle();
    }
  };

  tracker = createSilenceTracker({
    silenceMs,
    startGraceMs,
    minMs,
    maxMs,
    onSilence: (autoReason) => stopWith(autoReason),
  });

  try {
    native.start({
      lang,
      interimResults: true,
      // Continuous on, because ending the capture is the silence tracker's
      // job — the platform defaults cut the user off mid-sentence.
      continuous: true,
      addsPunctuation: true,
      requiresOnDeviceRecognition: false,
      contextualStrings,
      volumeChangeEventOptions: { enabled: true, intervalMillis: 200 },
    });
  } catch (error) {
    ended = true;
    tracker.stop();
    teardown();
    onError?.(error instanceof Error ? error : new Error(String(error)));
    return { stop: () => {}, abort: () => {} };
  }

  return {
    stop: () => stopWith('manual'),
    abort: () => stopWith('abort'),
  };
}

function startWitSpeech({
  onResult,
  onEnd,
  onError,
  onProcessing,
  silenceMs,
  startGraceMs,
  minMs,
  maxMs,
}) {
  let recorder = null;
  let finished = false;
  let reason = null;
  let tracker = null;

  const finish = async (transcribe, nextReason) => {
    if (finished) return;
    finished = true;
    if (nextReason) reason = nextReason;
    tracker?.stop();

    const current = recorder;
    recorder = null;

    if (!current) {
      onEnd?.(reason ?? 'stop');
      return;
    }

    try {
      await current.stop();
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      const uri = current.uri;
      if (transcribe && uri) onProcessing?.();
      if (transcribe && uri) {
        const text = await transcribeWithWit(uri);
        if (text) onResult?.(text, true);
        else onError?.(new Error('Wit.ai returned an empty transcript.'));
      }
    } catch (error) {
      if (transcribe) onError?.(error instanceof Error ? error : new Error(String(error)));
    } finally {
      onEnd?.(reason ?? 'stop');
    }
  };

  tracker = createSilenceTracker({
    silenceMs,
    startGraceMs,
    minMs,
    maxMs,
    // Wit transcribes only after the clip is closed, so metering is the only
    // way to know the user stopped talking. ~-45 dBFS is comfortably above
    // room tone and below normal speech.
    levelFloor: -45,
    readLevel: () => readRecorderLevel(recorder),
    onSilence: () => finish(true, 'silence'),
  });

  const startRecording = async () => {
    try {
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      const created = new AudioModule.AudioRecorder(WIT_RECORDING_OPTIONS);
      await created.prepareToRecordAsync();
      if (finished) {
        await created.stop().catch(() => {});
        return;
      }
      recorder = created;
      created.record();
    } catch (error) {
      tracker?.stop();
      onError?.(error instanceof Error ? error : new Error(String(error)));
      onEnd?.('error');
    }
  };

  startRecording();

  return {
    stop: () => {
      finish(true, 'manual');
    },
    abort: () => {
      finish(false, 'abort');
    },
  };
}

/**
 * Start listening. Returns a controller with `stop()` and `abort()`.
 * Every callback is optional.
 *
 * The capture always ends by itself: after `silenceMs` of quiet once the user
 * has spoken, after `startGraceMs` if they never speak, or after `maxMs` at
 * the latest. `stop()` is the manual override; `abort()` discards the audio.
 *
 * @param {object} [options]
 * @param {string} [options.lang]
 * @param {number} [options.silenceMs]      quiet time that ends the capture
 * @param {number} [options.startGraceMs]   time allowed to start speaking
 * @param {number} [options.maxMs]          hard ceiling on one capture
 * @param {string[]} [options.contextualStrings]
 * @param {(text: string, isFinal: boolean) => void} [options.onResult]
 * @param {() => void} [options.onProcessing]  the clip closed and is being transcribed
 * @param {(reason: string) => void} [options.onEnd]   reason is one of
 *        'silence' | 'nospeech' | 'timeout' | 'manual' | 'abort' | 'stop' | 'error'
 * @param {(error: Error) => void} [options.onError]
 */
export function startSpeech({
  lang = 'en-US',
  silenceMs = SILENCE_MS,
  startGraceMs = START_GRACE_MS,
  minMs = MIN_MS,
  maxMs = MAX_MS,
  contextualStrings = DOMAIN_VOCABULARY,
  onResult,
  onProcessing,
  onEnd,
  onError,
} = {}) {
  const options = {
    lang,
    onResult,
    onProcessing,
    onEnd,
    onError,
    silenceMs,
    startGraceMs,
    minMs,
    maxMs,
  };

  if (native) {
    return startNativeSpeech({ ...options, contextualStrings });
  }

  if (witSpeechAvailable) {
    return startWitSpeech(options);
  }

  onError?.(
    new Error('Voice input is not configured. Add EXPO_PUBLIC_WIT_TOKEN to .env and restart.')
  );
  return { stop: () => {}, abort: () => {} };
}