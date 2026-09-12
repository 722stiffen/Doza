import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Button from '../../components/ui/Button';
import MicButton from '../../components/ui/MicButton';
import { useAuth } from '../../providers/AuthProvider';
import { useToast } from '../../providers/ToastProvider';
import { insertVoiceInput, parseVoice, updateVoiceInputParsed } from '../../services/voice';
import { saveAction } from '../../services/voiceActions';
import { setVoiceSession } from '../../lib/voiceSession';
import { sanitizeActions, scrubJson } from '../../lib/text';
import { PREF_KEYS, getPrefs } from '../../lib/prefs';
import {
  getSpeechPermission,
  requestSpeechPermission,
  speechAvailable,
  startSpeech,
} from '../../lib/speech';
import { colors, spacing } from '../../constants/theme';

function toLocale(language) {
  if (!language) return 'en-US';
  return language.includes('-') ? language : `${language}-${language.toUpperCase()}`;
}

export default function QuickCapture() {
  const router = useRouter();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('idle');
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState(null);

  const controller = useRef(null);
  const finalTranscript = useRef('');
  const locale = useRef('en-US');
  const processed = useRef(false);

  useEffect(() => {
    getPrefs(PREF_KEYS.voice).then((stored) => {
      locale.current = toLocale(stored?.language);
    });
  }, []);

  useEffect(() => () => controller.current?.abort(), []);

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }, [router]);

  const process = useCallback(
    async (text) => {
      if (processed.current) return;
      processed.current = true;

      if (!user?.id) {
        processed.current = false;
        setError('Your session expired. Sign in again.');
        return;
      }

      setStatus('working');
      setError(null);

      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const { data: row } = await insertVoiceInput(text, user.id);
      const { data, error: parseError } = await parseVoice(text, {
        timezone,
        locale: locale.current,
      });

      if (parseError) {
        processed.current = false;
        setStatus('idle');
        setError(parseError.message ?? 'Could not understand that.');
        return;
      }

      const actions = sanitizeActions(data?.actions);
      if (row?.id) await updateVoiceInputParsed(row.id, data);

      if (!actions.length) {
        processed.current = false;
        setStatus('idle');
        setError('Nothing actionable found.');
        return;
      }

      if (actions.length === 1) {
        const result = await saveAction(actions[0], user.id, { shoppingListId: null });
        if (result) {
          processed.current = false;
          setStatus('idle');
          setError(result.message ?? 'Could not save that.');
          return;
        }
        queryClient.invalidateQueries();
        toast.success('Saved to Doza');
        close();
        return;
      }

      setVoiceSession({ transcript: text, locale: locale.current, timezone, actions });
      router.replace('/voice/confirm');
    },
    [close, queryClient, router, toast, user?.id]
  );

  const start = useCallback(async () => {
    setError(null);
    setTranscript('');
    finalTranscript.current = '';
    processed.current = false;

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
        setTranscript(text);
        if (isFinal && text.trim()) finalTranscript.current = text.trim();
      },
      onEnd: () => {
        controller.current = null;
        const text = finalTranscript.current.trim();
        if (text) process(text);
        else setStatus('idle');
      },
      onError: (speechError) => {
        controller.current = null;
        setStatus('idle');
        setError(scrubJson(speechError.message) || 'That did not work. Try again.');
      },
    });
    setStatus('listening');
  }, [process]);

  const onMicPress = useCallback(() => {
    if (status === 'listening') controller.current?.stop();
    else if (status === 'idle') start();
  }, [start, status]);

  const busy = status === 'working';
  const listening = status === 'listening';

  return (
    <Screen padded={false}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text variant="heading">Quick capture</Text>
          <Pressable onPress={close} style={styles.close} accessibilityLabel="Close">
            <Ionicons name="close" size={22} color={colors.textMuted} />
          </Pressable>
        </View>

        <View style={styles.center}>
          <Text variant="heading" style={styles.heading}>
            {busy ? 'Understanding…' : listening ? 'Listening…' : 'Speak to Doza'}
          </Text>

          <MicButton
            listening={listening}
            busy={busy}
            onPress={onMicPress}
            disabled={busy}
            style={styles.mic}
          />

          <Text variant="body" color={colors.textMuted} style={styles.hint}>
            {busy
              ? 'One moment.'
              : listening
                ? transcript || 'Go ahead — I am listening.'
                : 'Tap the mic and say a single item — it saves instantly.'}
          </Text>

          {error ? (
            <Text variant="caption" color={colors.danger} style={styles.error}>
              {error}
            </Text>
          ) : null}
        </View>

        <View style={styles.actions}>
          <Button label="Cancel" variant="ghost" onPress={close} />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
  },
  close: {
    padding: spacing.xs,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  mic: {
    marginBottom: spacing.lg,
  },
  hint: {
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },
  error: {
    marginTop: spacing.md,
    textAlign: 'center',
  },
  actions: {
    gap: spacing.sm,
  },
});