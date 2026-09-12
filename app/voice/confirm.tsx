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
 * A card title that is always a readable string. If a title somehow arrived as
 * an object or a serialized blob, pull the useful name out of it instead of
 * printing JSON at the user.
 */
function readableTitle(action) {
  const raw = action?.title;
  if (typeof raw === 'string') {
    const text = raw.trim();
    if (text && !text.startsWith('{') && !text.startsWith('[')) return text;
    try {
      const parsed = JSON.parse(text);
      const inner = parsed?.title ?? parsed?.name ?? parsed?.text;
      if (typeof inner === 'string' && inner.trim()) return inner.trim();
    } catch {
      // Not JSON after all — show the original text.
    }
    return text || 'Untitled';
  }
  if (raw && typeof raw === 'object') {
    const inner = raw.title ?? raw.name ?? raw.text;
    if (typeof inner === 'string' && inner.trim()) return inner.trim();
  }
  return 'Untitled';
}

function subtitle(action) {
  if (!action || typeof action !== 'object') return '';
  if (action.type === 'shopping_list' && Array.isArray(action.items)) {
    return action.items.map((item) => String(item)).join(', ');
  }
  const parts = [];
  if (typeof action.date === 'string' && action.date) parts.push(prettyDate(action.date));
  if (typeof action.time === 'string' && action.time) parts.push(prettyTime(action.time));
  if (typeof action.notes === 'string' && action.notes) parts.push(action.notes);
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
    // Only plain objects can be rendered as cards. Anything else (a stray
    // string, null, a nested response) is dropped rather than printed raw.
    const parsed = Array.isArray(session?.actions) ? session.actions : [];
    setActions(
      parsed.filter((action) => action && typeof action === 'object' && !Array.isArray(action))
    );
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
        setError(result.message ?? 'Could not save everything.');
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
            {error}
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