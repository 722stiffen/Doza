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

function combine(date, time) {
  if (!date) return null;
  const parsed = new Date(`${date}T${time ?? '09:00'}:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function subtitle(action) {
  if (action.type === 'shopping_list' && Array.isArray(action.items)) {
    return action.items.join(', ');
  }
  const parts = [];
  if (action.date) parts.push(action.date);
  if (action.time) parts.push(action.time);
  if (action.notes) parts.push(action.notes);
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
    setActions(Array.isArray(session?.actions) ? session.actions : []);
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
                  {LABELS[action.type] ?? action.type}
                </Text>
                <Text variant="body" style={styles.itemTitle}>
                  {action.title}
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