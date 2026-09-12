import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import PressableScale from '../../components/ui/PressableScale';
import StreakCard from '../../components/ui/StreakCard';
import { useAuth } from '../../providers/AuthProvider';
import { completeTask, getTasksForRange, updateTask } from '../../services/tasks';
import { deleteEvent, getEvents, updateEvent } from '../../services/events';
import { deleteReminder, getReminders, updateReminder } from '../../services/reminders';
import { getAllItems } from '../../services/lists';
import { getProfile } from '../../services/profiles';
import { activityWindowStart, buildStreak, getActivitySince } from '../../services/streaks';
import { endOfDay, formatHeaderDate, formatTime, greeting, startOfDay } from '../../lib/date';
import { readableText } from '../../lib/text';
import { colors, radius, spacing } from '../../constants/theme';

const KIND_ACCENT = {
  task: colors.accent,
  event: colors.warning,
  reminder: colors.success,
};

const SNOOZE_MINUTES = 10;

/** Days shown in the home streak strip. */
const STREAK_DAYS = 7;

/** Relative label such as "in 36 min" or "now". */
function relativeLabel(iso) {
  if (!iso) return '';
  const mins = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
  if (mins <= 0) return 'now';
  if (mins < 60) return `in ${mins} min`;
  if (mins < 1440) return `in ${Math.round(mins / 60)} h`;
  return `in ${Math.round(mins / 1440)} d`;
}

/** First name only — never falls back to the email address. */
function firstName(profile, user) {
  const full =
    profile?.display_name?.trim() ||
    user?.user_metadata?.full_name?.trim() ||
    '';
  if (full) return full.split(/\s+/)[0];
  return 'there';
}

function dayVibe(count) {
  if (count === 0) return 'Nothing on your plate.';
  const hour = new Date().getHours();
  if (hour < 12) return 'Busy morning ahead.';
  if (hour < 18) return 'Busy afternoon ahead.';
  return 'Busy evening ahead.';
}

export default function Home() {
  const router = useRouter();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [actionKey, setActionKey] = useState(null);

  const todayStart = startOfDay().toISOString();
  const todayEnd = endOfDay().toISOString();
  const todayStartMs = new Date(todayStart).getTime();
  const todayEndMs = new Date(todayEnd).getTime();

  const profileQuery = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      const { data, error } = await getProfile(user.id);
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const tasksQuery = useQuery({
    queryKey: ['tasks', 'today', todayStart],
    queryFn: async () => {
      const { data, error } = await getTasksForRange(todayStart, todayEnd);
      if (error) throw error;
      return (data ?? []).filter((task) => task.status !== 'completed');
    },
    enabled: !!user,
  });

  const eventsQuery = useQuery({
    queryKey: ['events', 'today', todayStart],
    queryFn: async () => {
      const { data, error } = await getEvents();
      if (error) throw error;
      return (data ?? []).filter((event) => {
        const starts = new Date(event.starts_at).getTime();
        return starts >= todayStartMs && starts <= todayEndMs;
      });
    },
    enabled: !!user,
  });

  const remindersQuery = useQuery({
    queryKey: ['reminders'],
    queryFn: async () => {
      const { data, error } = await getReminders();
      if (error) throw error;
      return (data ?? []).filter((reminder) => {
        const at = new Date(reminder.remind_at).getTime();
        return at >= todayStartMs && at <= todayEndMs;
      });
    },
    enabled: !!user,
  });

  const streakQuery = useQuery({
    queryKey: ['streak', todayStart],
    queryFn: async () => {
      const since = activityWindowStart(STREAK_DAYS);
      const { data, error } = await getActivitySince(since);
      if (error) throw error;
      return buildStreak(data, { days: STREAK_DAYS });
    },
    enabled: !!user,
  });

  const itemsQuery = useQuery({
    queryKey: ['shopping-items'],
    queryFn: async () => {
      const { data, error } = await getAllItems();
      if (error) throw error;
      return (data ?? []).filter((item) => !item.checked);
    },
    enabled: !!user,
  });

  const tasks = tasksQuery.data ?? [];
  const events = eventsQuery.data ?? [];
  const reminders = remindersQuery.data ?? [];
  const itemsToBuy = itemsQuery.data ?? [];
  const streak = streakQuery.data;

  const items = useMemo(
    () =>
      [
        ...events.map((event) => ({
          key: `event-${event.id}`,
          id: event.id,
          kind: 'event',
          title: event.title,
          at: event.starts_at,
        })),
        ...tasks.map((task) => ({
          key: `task-${task.id}`,
          id: task.id,
          kind: 'task',
          title: task.title,
          at: task.due_at,
        })),
        ...reminders.map((reminder) => ({
          key: `reminder-${reminder.id}`,
          id: reminder.id,
          kind: 'reminder',
          title: reminder.title,
          at: reminder.remind_at,
        })),
      ].sort((a, b) => {
        const at = a.at ? new Date(a.at).getTime() : Infinity;
        const bt = b.at ? new Date(b.at).getTime() : Infinity;
        return at - bt;
      }),
    [events, tasks, reminders]
  );

  const isLoading =
    profileQuery.isLoading ||
    tasksQuery.isLoading ||
    eventsQuery.isLoading ||
    remindersQuery.isLoading ||
    itemsQuery.isLoading;

  const total = items.length;
  const next = items.find((item) => item.at && new Date(item.at).getTime() >= Date.now()) ?? null;
  const isEmpty = total === 0 && itemsToBuy.length === 0;

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
    queryClient.invalidateQueries({ queryKey: ['events'] });
    queryClient.invalidateQueries({ queryKey: ['reminders'] });
    queryClient.invalidateQueries({ queryKey: ['shopping-items'] });
    queryClient.invalidateQueries({ queryKey: ['streak'] });
  };

  const snoozeMutation = useMutation({
    mutationFn: async (item: any) => {
      if (!item.at) return null;
      const at = new Date(new Date(item.at).getTime() + SNOOZE_MINUTES * 60000).toISOString();
      if (item.kind === 'task') return updateTask(item.id, { due_at: at });
      if (item.kind === 'reminder') return updateReminder(item.id, { remind_at: at });
      return updateEvent(item.id, { starts_at: at });
    },
    onSuccess: invalidateAll,
    onSettled: () => setActionKey(null),
  });

  const doneMutation = useMutation({
    mutationFn: async (item: any) => {
      if (item.kind === 'task') return completeTask(item.id);
      if (item.kind === 'reminder') return deleteReminder(item.id);
      return deleteEvent(item.id);
    },
    onSuccess: invalidateAll,
    onSettled: () => setActionKey(null),
  });

  const runAction = (item, kind) => {
    setActionKey(`${item.key}:${kind}`);
    if (kind === 'snooze') snoozeMutation.mutate(item);
    else doneMutation.mutate(item);
  };

  const glanceRows = [
    {
      key: 'items',
      icon: 'cart-outline',
      label: itemsToBuy.length === 1 ? '1 item to buy' : `${itemsToBuy.length} items to buy`,
      onPress: () => router.push('/lists'),
    },
    {
      key: 'tasks',
      icon: 'checkbox-outline',
      label: tasks.length === 1 ? '1 task' : `${tasks.length} tasks`,
      onPress: () => router.push('/tasks'),
    },
    {
      key: 'events',
      icon: 'calendar-outline',
      label: events.length === 1 ? '1 event' : `${events.length} events`,
      onPress: () => router.push('/day'),
    },
  ];

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text variant="caption" color={colors.textMuted}>
            {formatHeaderDate()}
          </Text>
          <Text variant="title" style={styles.greeting}>
            {greeting()}, {firstName(profileQuery.data, user)}
          </Text>

          {isLoading ? null : (
            <>
              <Text variant="body" color={colors.textMuted} style={styles.summary}>
                {total === 0
                  ? 'Nothing scheduled today.'
                  : `You have ${total} ${total === 1 ? 'thing' : 'things'} today.`}
              </Text>
              <Text variant="body" color={colors.textMuted} style={styles.subSummary}>
                {dayVibe(total)}
              </Text>
            </>
          )}
        </View>

        {!isLoading ? (
          <StreakCard
            streak={streak?.streak ?? 0}
            days={streak?.window ?? []}
            totalThisWeek={streak?.totalThisWeek ?? 0}
            loading={streakQuery.isLoading}
          />
        ) : null}

        {isLoading ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : isEmpty ? (
          <EmptyState
            icon="sparkles-outline"
            title="Your day is clear"
            message="Tap the microphone and tell me what you need."
            style={styles.empty}
          />
        ) : (
          <>
            <View style={styles.section}>
              <Text variant="label" color={colors.textMuted}>
                NEXT UP
              </Text>
              <Card
                style={styles.focus}
                accent={next ? KIND_ACCENT[next.kind] : undefined}
                index={0}
              >
                {next ? (
                  <>
                    <Text variant="heading" style={styles.focusTitle}>
                      {readableText(next.title, 'Untitled')}
                    </Text>
                    <Text variant="caption" color={colors.textMuted} style={styles.focusMeta}>
                      {formatTime(next.at)} · {relativeLabel(next.at)}
                    </Text>

                    <View style={styles.focusActions}>
                      <PressableScale
                        style={styles.actionButton}
                        onPress={() => runAction(next, 'snooze')}
                        disabled={actionKey === `${next.key}:snooze`}
                      >
                        <Text variant="label" color={colors.text}>
                          {actionKey === `${next.key}:snooze` ? '…' : 'Snooze'}
                        </Text>
                      </PressableScale>
                      <PressableScale
                        style={[styles.actionButton, styles.actionPrimary]}
                        onPress={() => runAction(next, 'done')}
                        disabled={actionKey === `${next.key}:done`}
                      >
                        <Text variant="label" color={colors.text}>
                          {actionKey === `${next.key}:done` ? '…' : 'Done'}
                        </Text>
                      </PressableScale>
                    </View>
                  </>
                ) : (
                  <>
                    <Text variant="heading" style={styles.focusTitle}>
                      Nothing left today.
                    </Text>
                    <Text variant="caption" color={colors.textMuted} style={styles.focusMeta}>
                      Enjoy the rest of your day.
                    </Text>
                  </>
                )}
              </Card>
            </View>

            <View style={styles.section}>
              <Text variant="label" color={colors.textMuted}>
                TODAY AT A GLANCE
              </Text>
              <View style={styles.glance}>
                {glanceRows.map((row) => (
                  <Pressable
                    key={row.key}
                    onPress={row.onPress}
                    style={({ pressed }) => [styles.glanceRow, pressed && styles.glanceRowPressed]}
                  >
                    <Ionicons name={row.icon as any} size={20} color={colors.accent} />
                    <Text variant="body" style={styles.glanceLabel}>
                      {row.label}
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                  </Pressable>
                ))}
              </View>
              <Text variant="caption" color={colors.textMuted} style={styles.glanceHint}>
                Tap any to expand
              </Text>
            </View>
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
  header: {
    marginTop: spacing.lg,
  },
  greeting: {
    marginTop: spacing.xs,
  },
  summary: {
    marginTop: spacing.md,
  },
  subSummary: {
    marginTop: spacing.xs,
  },
  section: {
    marginTop: spacing.xl,
  },
  loading: {
    marginTop: spacing.xl,
  },
  empty: {
    marginTop: spacing.md,
  },
  focus: {
    marginTop: spacing.md,
    borderRadius: radius.md,
  },
  focusTitle: {
    marginTop: spacing.xs,
  },
  focusMeta: {
    marginTop: spacing.xs,
  },
  focusActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  actionButton: {
    flex: 1,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    backgroundColor: colors.neutralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPrimary: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  glance: {
    marginTop: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  glanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.neutralBorder,
  },
  glanceRowPressed: {
    backgroundColor: colors.neutralSoft,
  },
  glanceLabel: {
    flex: 1,
    marginLeft: spacing.sm,
  },
  glanceHint: {
    marginTop: spacing.sm,
  },
});