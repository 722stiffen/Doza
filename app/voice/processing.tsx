import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Button from '../../components/ui/Button';
import { useAuth } from '../../providers/AuthProvider';
import { insertVoiceInput, parseVoice, updateVoiceInputParsed } from '../../services/voice';
import { getVoiceSession, patchVoiceSession } from '../../lib/voiceSession';
import { sanitizeActions, scrubJson } from '../../lib/text';
import { colors, spacing } from '../../constants/theme';

/**
 * Never show a serialized response body to the user. If an upstream error
 * slipped through as raw JSON, fall back to a sentence they can act on.
 */
function friendlyError(message, fallback) {
  // Strips JSON from anywhere in the sentence, not just the start — these
  // messages often wrap a raw response body in the middle.
  const text = scrubJson(message);
  if (!text || text.startsWith('{') || text.startsWith('[')) return fallback;
  return text;
}

export default function VoiceProcessing() {
  const router = useRouter();
  const { user } = useAuth();
  const [message, setMessage] = useState('Saving what you said…');
  const [error, setError] = useState(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return undefined;
    started.current = true;
    let active = true;

    (async () => {
      const session = getVoiceSession();
      const transcript = session?.transcript?.trim();

      if (!transcript) {
        router.replace('/(tabs)/speak');
        return;
      }

      if (!user?.id) {
        if (active) setError('Your session expired. Sign in again.');
        return;
      }

      // Item 22 — persist the raw transcript BEFORE parsing.
      const { data: row, error: insertError } = await insertVoiceInput(transcript, user.id);
      if (!active) return;
      if (insertError) {
        setError(friendlyError(insertError.message, 'Could not save that. Try again.'));
        return;
      }

      setMessage('Understanding…');

      const { data, error: parseError } = await parseVoice(transcript, {
        timezone: session.timezone,
        locale: session.locale,
      });
      if (!active) return;
      if (parseError) {
        setError(friendlyError(parseError.message, 'Could not understand that.'));
        return;
      }

      // Normalise once here. Everything downstream — the confirm cards and
      // the rows that get saved — then works with plain strings only.
      const actions = sanitizeActions(data?.actions);

      if (row?.id) {
        await updateVoiceInputParsed(row.id, data);
      }
      if (!active) return;

      patchVoiceSession({ voiceInputId: row?.id ?? null, actions });

      if (!actions.length) {
        setMessage('Nothing actionable found.');
        return;
      }

      router.replace('/voice/confirm');
    })();

    return () => {
      active = false;
    };
  }, [router, user?.id]);

  return (
    <Screen padded={false}>
      <View style={styles.content}>
        {error ? (
          <>
            <Text variant="heading" style={styles.heading}>
              That did not work
            </Text>
            <Text variant="body" color={colors.textMuted} style={styles.sub}>
              {error}
            </Text>
            <Button
              label="Try again"
              onPress={() => router.replace('/(tabs)/speak')}
              style={styles.action}
            />
          </>
        ) : (
          <>
            <ActivityIndicator color={colors.accent} size="large" />
            <Text variant="body" color={colors.textMuted} style={styles.sub}>
              {message}
            </Text>
            {message === 'Nothing actionable found.' ? (
              <Button
                label="Back to voice"
                onPress={() => router.replace('/(tabs)/speak')}
                style={styles.action}
              />
            ) : null}
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  heading: {
    marginBottom: spacing.sm,
  },
  sub: {
    marginTop: spacing.md,
    textAlign: 'center',
  },
  action: {
    marginTop: spacing.lg,
    alignSelf: 'stretch',
  },
});