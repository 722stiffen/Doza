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
  const [listening, setListening] = useState(false);
  const [starting, setStarting] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState(null);

  const controller = useRef(null);
  const finalTranscript = useRef('');
  const locale = useRef('en-US');

  useEffect(() => {
    getPrefs(PREF_KEYS.voice).then((stored) => {
      locale.current = toLocale(stored?.language);
    });
  }, []);

  useEffect(() => () => controller.current?.abort(), []);

  const stopListening = useCallback(() => {
    controller.current?.stop();
    controller.current = null;
    setListening(false);
  }, []);

  const startListening = useCallback(async () => {
    setError(null);
    setTranscript('');
    finalTranscript.current = '';

    if (!speechAvailable) {
      setError('Voice input is not configured. Add EXPO_PUBLIC_WIT_TOKEN to .env and restart.');
      return;
    }

    setStarting(true);
    let permission = await getSpeechPermission();
    if (!permission.granted) permission = await requestSpeechPermission();
    if (!permission.granted) {
      setStarting(false);
      setError('Microphone or speech permission was denied.');
      return;
    }

    controller.current = startSpeech({
      lang: locale.current,
      onResult: (text, isFinal) => {
        setTranscript(text);
        if (isFinal && text.trim()) finalTranscript.current = text.trim();
      },
      onEnd: () => setListening(false),
      onError: (speechError) => {
        setError(speechError.message);
        setListening(false);
      },
    });
    setStarting(false);
    setListening(true);
  }, []);

  const onMicPress = useCallback(() => {
    if (listening) stopListening();
    else startListening();
  }, [listening, startListening, stopListening]);

  const onContinue = useCallback(() => {
    const text = (finalTranscript.current || transcript).trim();
    if (!text) {
      setError('Nothing was captured yet. Keep talking, then tap Continue.');
      return;
    }

    controller.current?.abort();
    controller.current = null;
    setListening(false);

    setVoiceSession({
      transcript: text,
      locale: locale.current,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    router.push('/voice/processing');
  }, [router, transcript]);

  return (
    <Screen style={styles.container}>
      <View style={styles.center}>
        <Text variant="heading">Speak to Doza</Text>
        <Text variant="body" color={colors.textMuted} style={styles.sub}>
          {listening
            ? transcript || 'Listening…'
            : 'Tap the microphone and say what you need.'}
        </Text>

        <MicButton
          listening={listening}
          busy={starting}
          onPress={onMicPress}
          disabled={starting}
          style={styles.mic}
        />

        {error ? (
          <Text variant="caption" color={colors.danger} style={styles.error}>
            {error}
          </Text>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Button
          label={listening ? 'Stop' : 'Start listening'}
          variant="secondary"
          onPress={onMicPress}
          disabled={starting}
        />
        <Button
          label="Continue"
          onPress={onContinue}
          disabled={!transcript}
          style={styles.continue}
        />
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
  error: {
    marginTop: spacing.md,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },
  actions: {
    gap: spacing.sm,
  },
  continue: {
    marginTop: spacing.xs,
  },
});