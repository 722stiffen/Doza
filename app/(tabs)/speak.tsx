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
import { colors, spacing } from '../../constants/theme';

function toLocale(language) {
  if (!language) return 'en-US';
  return language.includes('-') ? language : `${language}-${language.toUpperCase()}`;
}

export default function Speak() {
  const router = useRouter();
  const [status, setStatus] = useState('idle');
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState(null);

  const controller = useRef(null);
  const finalTranscript = useRef('');
  const transcriptRef = useRef('');
  const locale = useRef('en-US');

  useEffect(() => {
    getPrefs(PREF_KEYS.voice).then((stored) => {
      locale.current = toLocale(stored?.language);
    });
  }, []);

  useEffect(() => () => controller.current?.abort(), []);

  // The mic is the only primary action. Tapping it while listening ends the
  // capture and hands the transcript to the processing screen — there is no
  // separate "Stop" or "Continue" button doing the same job.
  const finish = useCallback(() => {
    controller.current = null;
    const text = (finalTranscript.current || transcriptRef.current).trim();

    if (!text) {
      setStatus('idle');
      setError('Nothing was captured. Tap the mic and try again.');
      return;
    }

    setVoiceSession({
      transcript: text,
      locale: locale.current,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    router.push('/voice/processing');
  }, [router]);

  const startListening = useCallback(async () => {
    setError(null);
    setTranscript('');
    finalTranscript.current = '';
    transcriptRef.current = '';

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

    controller.current = startSpeech({
      lang: locale.current,
      onResult: (text, isFinal) => {
        transcriptRef.current = text;
        setTranscript(text);
        if (isFinal && text.trim()) finalTranscript.current = text.trim();
      },
      onEnd: finish,
      onError: (speechError) => {
        controller.current = null;
        setStatus('idle');
        setError(speechError.message);
      },
    });
    setStatus('listening');
  }, [finish]);

  const onMicPress = useCallback(() => {
    if (status === 'listening') controller.current?.stop();
    else if (status === 'idle') startListening();
  }, [startListening, status]);

  const cancel = useCallback(() => {
    controller.current?.abort();
    controller.current = null;
    finalTranscript.current = '';
    transcriptRef.current = '';
    setTranscript('');
    setStatus('idle');
    setError(null);
  }, []);

  const listening = status === 'listening';

  return (
    <Screen style={styles.container}>
      <View style={styles.center}>
        <Text variant="heading">{listening ? 'Listening…' : 'Speak to Doza'}</Text>
        <Text variant="body" color={colors.textMuted} style={styles.sub}>
          {listening ? transcript || 'Listening…' : 'Tap the mic and tell me what you need.'}
        </Text>

        <MicButton listening={listening} onPress={onMicPress} style={styles.mic} />

        <Text variant="caption" color={colors.textMuted} style={styles.hint}>
          {listening
            ? 'Tap the mic again when you are done.'
            : 'Try: "Remind me to call Mom tomorrow at 3."'}
        </Text>

        {error ? (
          <Text variant="caption" color={colors.danger} style={styles.error}>
            {error}
          </Text>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Button label="Cancel" variant="ghost" onPress={cancel} />
      </View>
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