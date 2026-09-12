import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Button from '../../components/ui/Button';
import MicButton from '../../components/ui/MicButton';
import { PREF_KEYS, getPrefs } from '../../lib/prefs';
import {
  getSpeechPermission,
  requestSpeechPermission,
  speechAvailable,
  startSpeech,
} from '../../lib/speech';
import { setVoiceSession } from '../../lib/voiceSession';
import { scrubJson } from '../../lib/text';
import { colors, spacing } from '../../constants/theme';

function toLocale(language) {
  if (!language) return 'en-US';
  return language.includes('-') ? language : `${language}-${language.toUpperCase()}`;
}

/** What to say when a capture ended without usable words. */
const END_MESSAGE = {
  nospeech: "I didn't hear anything. Tap the mic and speak up.",
  timeout: 'That ran long, so I stopped. Tap the mic and try again.',
  empty: 'Nothing was captured. Tap the mic and try again.',
};

export default function Speak() {
  const router = useRouter();
  const [status, setStatus] = useState('idle'); // idle | listening | transcribing
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState(null);

  const controller = useRef(null);
  const finalTranscript = useRef('');
  const transcriptRef = useRef('');
  const locale = useRef('en-US');
  const aborted = useRef(false);

  useEffect(() => {
    getPrefs(PREF_KEYS.voice).then((stored) => {
      locale.current = toLocale(stored?.language);
    });
  }, []);

  useEffect(() => () => controller.current?.abort(), []);

  /** Hand the finished transcript to the processing screen. */
  const submit = useCallback(() => {
    const text = (finalTranscript.current || transcriptRef.current).trim();
    if (!text) return false;

    setVoiceSession({
      transcript: text,
      locale: locale.current,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    router.push('/voice/processing');
    return true;
  }, [router]);

  /**
   * The capture ended by itself — the user went quiet, never started, or hit
   * the ceiling. Move on automatically instead of waiting for a Stop tap.
   */
  const onCaptureEnd = useCallback(
    (reason) => {
      controller.current = null;

      if (aborted.current || reason === 'abort') {
        aborted.current = false;
        setStatus('idle');
        return;
      }

      if (submit()) return;

      setStatus('idle');
      setError(END_MESSAGE[reason] ?? END_MESSAGE.empty);
    },
    [submit]
  );

  const startListening = useCallback(async () => {
    setError(null);
    setTranscript('');
    finalTranscript.current = '';
    transcriptRef.current = '';
    aborted.current = false;

    if (!speechAvailable) {
      setError('Voice input is not configured. Add EXPO_PUBLIC_WIT_TOKEN to .env and restart.');
      return;
    }

    let permission = await getSpeechPermission();
    if (!permission.granted) permission = await requestSpeechPermission();
    if (!permission.granted) {
      setError('Microphone or speech permission was denied.');
      return;
    }

    setStatus('listening');
    controller.current = startSpeech({
      lang: locale.current,
      onResult: (text, isFinal) => {
        transcriptRef.current = text;
        setTranscript(text);
        if (isFinal && text.trim()) finalTranscript.current = text.trim();
      },
      onProcessing: () => setStatus('transcribing'),
      onEnd: onCaptureEnd,
      onError: (speechError) => {
        controller.current = null;
        aborted.current = false;
        setStatus('idle');
        // The transcription error can carry a raw response body; never show it.
        setError(scrubJson(speechError.message) || 'That did not work. Tap the mic and try again.');
      },
    });
  }, [onCaptureEnd]);

  // Tapping the mic starts a capture, or ends one early if you are done.
  const onMicPress = useCallback(() => {
    if (status === 'listening') {
      setStatus('transcribing');
      controller.current?.stop();
    } else if (status === 'idle') {
      startListening();
    }
  }, [startListening, status]);

  const cancel = useCallback(() => {
    aborted.current = true;
    controller.current?.abort();
    controller.current = null;
    finalTranscript.current = '';
    transcriptRef.current = '';
    setTranscript('');
    setStatus('idle');
    setError(null);
  }, []);

  const listening = status === 'listening';
  const transcribing = status === 'transcribing';

  return (
    <Screen style={styles.container}>
      <View style={styles.center}>
        <Text variant="heading">
          {listening ? 'Listening…' : transcribing ? 'One moment…' : 'Speak to Doza'}
        </Text>
        <Text variant="body" color={colors.textMuted} style={styles.sub}>
          {listening
            ? transcript || 'Go ahead, I am listening.'
            : transcribing
              ? 'Writing down what you said.'
              : 'Tap the mic and tell me what you need.'}
        </Text>

        <MicButton listening={listening} onPress={onMicPress} style={styles.mic} />

        <Text variant="caption" color={colors.textMuted} style={styles.hint}>
          {listening
            ? 'I stop on my own once you go quiet — or tap the mic to finish early.'
            : 'Try: "Dinner at 9pm in September" or "Remind me to call Mom tomorrow at 3."'}
        </Text>

        {error ? (
          <Text variant="caption" color={colors.danger} style={styles.error}>
            {error}
          </Text>
        ) : null}
      </View>

      {status !== 'idle' ? (
        <View style={styles.actions}>
          <Button label="Cancel" variant="ghost" onPress={cancel} />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'space-between',
    paddingVertical: spacing.xl,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sub: {
    marginTop: spacing.sm,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },
  mic: {
    marginTop: spacing.xl,
  },
  hint: {
    marginTop: spacing.lg,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },
  error: {
    marginTop: spacing.md,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },
  actions: {
    gap: spacing.sm,
  },
});