// Speech-to-text wrapper with two backends:
//   1. `expo-speech-recognition` — on-device, native only (needs a dev build).
//   2. Wit.ai (Meta) — records with `expo-audio` and posts the clip to Wit's
//      speech endpoint. Works in Expo Go.
//
// The Wit fallback is used automatically whenever the native module is absent.

import { Platform } from 'react-native';
import {
  AudioModule,
  AudioQuality,
  IOSOutputFormat,
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';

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

// Wit.ai's /speech endpoint rejects the `audio/mp4` container that
// `RecordingPresets.HIGH_QUALITY` produces (`.m4a`). Record in a format it
// does accept instead: 16-bit PCM WAV on iOS, ADTS AAC on Android, WebM on
// web. `contentTypeFor` maps the resulting extension to a matching type.
const WIT_RECORDING_OPTIONS = {
  extension: Platform.OS === 'ios' ? '.wav' : Platform.OS === 'web' ? '.webm' : '.aac',
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 128000,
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
  if (!text) {
    // Surface what Wit actually replied (status, content type, body snippet)
    // instead of a bare "empty transcript" so the cause is visible.
    const snippet = String(raw ?? '').slice(0, 300);
    const error = new Error(
      `Wit.ai returned no text (status ${response.status}, content-type ${response.headers.get(
        'content-type'
      )}, body: ${snippet || '<empty>'}, sent ${type}, ${fileBlob.size} bytes).`
    );
    error.raw = raw;
    throw error;
  }
  return text;
}

function startNativeSpeech({ lang, onResult, onEnd, onError }) {
  const subscriptions = [];

  const listen = (name, handler) => {
    if (!handler) return;
    try {
      const subscription = native.addListener(name, handler);
      if (subscription?.remove) subscriptions.push(subscription);
    } catch {
      // Listener registration is best-effort.
    }
  };

  listen('result', (event) => {
    const transcript = event?.results?.[0]?.transcript ?? '';
    onResult?.(transcript, Boolean(event?.isFinal));
  });

  listen('error', (event) => {
    const error = new Error(event?.message ?? event?.error ?? 'Speech recognition failed.');
    error.code = event?.error ?? null;
    onError?.(error);
  });

  listen('end', () => onEnd?.());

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

  try {
    native.start({
      lang,
      interimResults: true,
      continuous: true,
      addsPunctuation: true,
      requiresOnDeviceRecognition: false,
    });
  } catch (error) {
    teardown();
    onError?.(error instanceof Error ? error : new Error(String(error)));
    return { stop: () => {}, abort: () => {} };
  }

  return {
    stop: () => {
      try {
        native.stop();
      } catch {
        // Nothing to stop.
      }
    },
    abort: () => {
      try {
        native.abort();
      } catch {
        // Nothing to abort.
      }
      teardown();
    },
  };
}

function startWitSpeech({ onResult, onEnd, onError }) {
  let recorder = null;
  let finished = false;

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
      onError?.(error instanceof Error ? error : new Error(String(error)));
      onEnd?.();
    }
  };

  startRecording();

  const finish = async (transcribe) => {
    if (finished) return;
    finished = true;

    const current = recorder;
    recorder = null;

    if (!current) {
      onEnd?.();
      return;
    }

    try {
      await current.stop();
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      const uri = current.uri;
      if (transcribe && uri) {
        const text = await transcribeWithWit(uri);
        if (text) onResult?.(text, true);
        else onError?.(new Error('Wit.ai returned an empty transcript.'));
      }
    } catch (error) {
      onError?.(error instanceof Error ? error : new Error(String(error)));
    } finally {
      onEnd?.();
    }
  };

  return {
    stop: () => {
      finish(true);
    },
    abort: () => {
      finish(false);
    },
  };
}

/**
 * Start listening. Returns a controller with `stop()` and `abort()`.
 * Every callback is optional.
 *
 * @param {object} [options]
 * @param {string} [options.lang]
 * @param {(text: string, isFinal: boolean) => void} [options.onResult]
 * @param {() => void} [options.onEnd]
 * @param {(error: Error) => void} [options.onError]
 */
export function startSpeech({ lang = 'en-US', onResult, onEnd, onError } = {}) {
  if (native) {
    return startNativeSpeech({ lang, onResult, onEnd, onError });
  }

  if (witSpeechAvailable) {
    return startWitSpeech({ onResult, onEnd, onError });
  }

  onError?.(
    new Error('Voice input is not configured. Add EXPO_PUBLIC_WIT_TOKEN to .env and restart.')
  );
  return { stop: () => {}, abort: () => {} };
}