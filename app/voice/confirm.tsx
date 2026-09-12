import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { useAuth } from '../../providers/AuthProvider';
import { useToast } from '../../providers/ToastProvider';
import { saveAction } from '../../services/voiceActions';
import { clearVoiceSession, getVoiceSession } from '../../lib/voiceSession';
import { readableText, sanitizeActions, scrubJson } from '../../lib/text';
import { colors, spacing } from '../../constants/theme';

const LABELS = {
  task: 'Task',
  event: 'Event',
  reminder: 'Reminder',
  note: 'Note',
  shopping_list: 'Shopping list',
  shopping_item: 'Shopping item',
};

/** "Fri, Sep 12" — falls back to the raw value if the date is unreadable. */
function prettyDate(date) {
  const parsed = new Date(`${date}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

/** "9:00 PM" from a 24-hour "21:00". */
function prettyTime(time) {
  const [hour, minute] = String(time).split(':').map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return time;
  const parsed = new Date();
  parsed.setHours(hour, minute, 0, 0);
  return parsed.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/**
 * A card title that is always a readable string. Delegates to the shared
 * helper so the review screen and the saved rows agree on what "readable"
 * means — this file used to keep its own copy that could still fall through
 * to the raw blob when the JSON had no recognisable name field.
 */
function readableTitle(action) {
  return readableText(action?.title ?? action?.name, 'Untitled');
}

function subtitle(action) {
  if (!action || typeof action !== 'object') return '';
  if (action.type === 'shopping_list' && Array.isArray(action.items)) {
    // Items can be strings or objects ("{name, quantity}"); String(object)
    // would print "[object Object]", so unwrap each one.
    return action.items.map((item) => readableText(item)).filter(Boolean).join(', ');
  }
  const parts = [];
  if (typeof action.date === 'string' && action.date) parts.push(prettyDate(action.date));
  if (typeof action.time === 'string' && action.time) parts.push(prettyTime(action.time));
  if (typeof action.notes === 'string' && action.notes) {
    parts.push(readableText(action.notes));
  }
  return parts.join(' · ');
}

export default function VoiceConfirm() {
  const router = useRouter();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [actions, setActions] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const session = getVoiceSession();

    // Sanitise again here, at the point of use. The write paths already do
    // this, but the session is a module-level singleton that survives fast
    // refresh — so a value stashed by an older build (or a half-migrated
    // bundle) can still be sitting in it. Re-cleaning costs nothing and makes
    // this screen correct regardless of what put the data there.
    const parsed = Array.isArray(session?.actions) ? session.actions : [];
    const clean = sanitizeActions(parsed);

    if (__DEV__ && clean.length !== parsed.length) {
      // Visible in the Metro console if a malformed action ever slips through.
      console.warn('[voice] dropped malformed actions on review', { parsed, clean });
    }

    setActions(clean);
  }, []);

  const count = actions.length;

  const onSave = useCallback(async () => {
    if (!user?.id || saving) return;
    setSaving(true);
    setError(null);

    const context = { shoppingListId: null };
    for (const action of actions) {
      const result = await saveAction(action, user.id, context);
      if (result) {
        // A Supabase error carries its detail in several fields, any of which
        // can hold a JSON body. Strip it before it reaches the screen.
        const source: any = result;
        const detail =
          scrubJson(source.message) ||
          scrubJson(source.details) ||
          scrubJson(source.hint) ||
          'Could not save everything.';
        setError(detail);
        setSaving(false);
        return;
      }
    }

    queryClient.invalidateQueries();
    clearVoiceSession();
    setSaving(false);
    setDone(true);
    toast.success('Saved to Doza');
  }, [actions, queryClient, saving, toast, user?.id]);

  const onDiscard = useCallback(() => {
    clearVoiceSession();
    router.replace('/(tabs)/speak');
  }, [router]);

  const backHome = useCallback(() => router.replace('/(tabs)'), [router]);

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text variant="title" style={styles.title}>
          {done ? 'Saved' : 'Review'}
        </Text>
        <Text variant="caption" color={colors.textMuted} style={styles.sub}>
          {done
            ? 'Doza stored everything you said.'
            : count === 1
              ? '1 action found.'
              : `${count} actions found.`}
        </Text>

        {!done ? (
          <View style={styles.list}>
            {actions.map((action, index) => (
              <Card key={`${action.type}-${index}`} style={styles.item}>
                <Text variant="label" color={colors.accent}>
                  {LABELS[action?.type] ?? 'Item'}
                </Text>
                <Text variant="body" style={styles.itemTitle}>
                  {readableTitle(action)}
                </Text>
                {subtitle(action) ? (
                  <Text variant="caption" color={colors.textMuted} style={styles.itemSub}>
                    {subtitle(action)}
                  </Text>
                ) : null}
              </Card>
            ))}
          </View>
        ) : null}

        {error ? (
          <Text variant="caption" color={colors.danger} style={styles.error}>
            {scrubJson(error)}
          </Text>
        ) : null}

        {done ? (
          <Button label="Back to home" onPress={backHome} style={styles.action} />
        ) : (
          <>
            <Button
              label={count === 1 ? 'Save 1 item' : `Save ${count} items`}
              onPress={onSave}
              loading={saving}
              disabled={!count || !user?.id}
              style={styles.action}
            />
            <Button label="Discard" variant="ghost" onPress={onDiscard} />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  title: {
    marginTop: spacing.lg,
  },
  sub: {
    marginTop: spacing.xs,
  },
  list: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  item: {
    paddingVertical: spacing.md,
  },
  itemTitle: {
    marginTop: spacing.xs,
  },
  itemSub: {
    marginTop: spacing.xs,
  },
  error: {
    marginTop: spacing.md,
  },
  action: {
    marginTop: spacing.lg,
  },
});