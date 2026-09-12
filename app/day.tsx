import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '../components/ui/Screen';
import Text from '../components/ui/Text';
import Card from '../components/ui/Card';
import Skeleton from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import PressableScale from '../components/ui/PressableScale';
import { useAuth } from '../providers/AuthProvider';
import { completeTask, getTasksForRange } from '../services/tasks';
import { getEvents } from '../services/events';
import { getReminders } from '../services/reminders';
import { endOfDay, formatHeaderDate, formatTime, startOfDay } from '../lib/date';
import { readableText } from '../lib/text';
import { colors, radius, spacing } from '../constants/theme';

/** Per-kind presentation for timeline rows and stat tiles. */
const KIND = {
  event: { icon: 'calendar-outline', color: colors.warning, label: 'Event' },
  task: { icon: 'checkbox-outline', color: colors.accent, label: 'Task' },
  reminder: { icon: 'alarm-outline', color: colors.success, label: 'Reminder' },
};

/** Never-crashing lookup: unknown kinds fall back to a neutral presentation. */
function kindStyle(key) {
  return KIND[key] ?? { icon: 'ellipse-outline', color: colors.textMuted, label: 'Item' };
}

/** Relative label such as "in 36 min", "now", or "2 h ago". */
function relativeLabel(iso) {
  if (!iso) return '';
  const mins = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
  if (mins === 0) return 'now';
  if (mins < 0) {
    const past = Math.abs(mins);
    if (past < 60) return `${past} min ago`;
    return `${Math.round(past / 60)} h ago`;
  }
  if (mins < 60) return `in ${mins} min`;
  if (mins < 1440) return `in ${Math.round(mins / 60)} h`;
  return `in ${Math.round(mins / 1440)} d`;
}

function tone(total) {
  if (total === 0) return 'Nothing scheduled yet.';
  if (total >= 6) return 'A busy day ahead.';
  if (total >= 3) return 'A steady day.';
  return 'A light day.';
}

export default function MyDay() {
  const router = useRouter();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const start = startOfDay().toISOString();
  const end = endOfDay().toISOString();
  const from = new Date(start).getTime();
  const to = new Date(end).getTime();

  const tasksQuery = useQuery({
    queryKey: ['day', 'tasks', start],
    queryFn: async () => {
      const { data, error } = await getTasksForRange(start, end);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const eventsQuery = useQuery({
    queryKey: ['day', 'events', start],
    queryFn: async () => {
      const { data, error } = await getEvents();
      if (error) throw error;
      return (data ?? []).filter((event) => {
        const t = new Date(event.starts_at).getTime();
        return t >= from && t <= to;
      });
    },
    enabled: !!user,
  });

  const remindersQuery = useQuery({
    queryKey: ['day', 'reminders', start],
    queryFn: async () => {
      const { data, error } = await getReminders();
      if (error) throw error;
      return (data ?? []).filter((reminder) => {
        const t = new Date(reminder.remind_at).getTime();
        return t >= from && t <= to;
      });
    },
    enabled: !!user,
  });

  const isLoading = tasksQuery.isLoading || eventsQuery.isLoading || remindersQuery.isLoading;

  const tasks = tasksQuery.data ?? [];
  const events = eventsQuery.data ?? [];
  const reminders = remindersQuery.data ?? [];

  const openTasks = tasks.filter((task) => task.status !== 'completed');
  const doneTasks = tasks.filter((task) => task.status === 'completed');

  const timeline = useMemo(() => {
    const rows = [
      ...events.map((event) => ({
        key: `event-${event.id}`,
        id: event.id,
        kind: 'event',
        title: event.title,
        at: event.starts_at,
        meta: event.location ?? null,
      })),
      ...openTasks.map((task) => ({
        key: `task-${task.id}`,
        id: task.id,
        kind: 'task',
        title: task.title,
        at: task.due_at,
        meta: null,
      })),
      ...reminders.map((reminder) => ({
        key: `reminder-${reminder.id}`,
        id: reminder.id,
        kind: 'reminder',
        title: reminder.title,
        at: reminder.remind_at,
        meta: null,
      })),
    ];

    return rows.sort((a, b) => {
      const at = a.at ? new Date(a.at).getTime() : Infinity;
      const bt = b.at ? new Date(b.at).getTime() : Infinity;
      return at - bt;
    });
  }, [events, openTasks, reminders]);

  const now = Date.now();
  const nextIndex = timeline.findIndex((row) => row.at && new Date(row.at).getTime() >= now);

  const completeMutation = useMutation({
    mutationFn: async (id: any) => {
      const { error } = await completeTask(id);
      if (error) throw error;
      return null;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['day'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['streak'] });
    },
  });

  const total = openTasks.length + events.length + reminders.length;
  const isEmpty = total === 0 && doneTasks.length === 0;
  const doneCount = doneTasks.length;
  const taskTotal = tasks.length;
  const progress = taskTotal ? doneCount / taskTotal : 0;

  const stats = [
    { key: 'event', count: events.length },
    { key: 'task', count: openTasks.length },
    { key: 'reminder', count: reminders.length },
  ];

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text variant="caption" color={colors.textMuted}>
            {formatHeaderDate()}
          </Text>
          <Text variant="title" style={styles.title}>
            My Day
          </Text>
        </View>

        {isLoading ? (
          <View style={styles.skeleton}>
            <Skeleton height={104} />
            <Skeleton height={64} />
            <Skeleton height={64} />
            <Skeleton height={64} />
          </View>
        ) : (
          <>
            <Card style={styles.hero}>
              <View style={styles.stats}>
                {stats.map((stat) => {
                  const kind = kindStyle(stat.key);
                  return (
                    <View key={stat.key} style={styles.stat}>
                      <View style={[styles.statIcon, { borderColor: kind.color }]}>
                        <Ionicons name={kind.icon} size={16} color={kind.color} />
                      </View>
                      <Text variant="heading" style={styles.statCount}>
                        {stat.count}
                      </Text>
                      <Text variant="caption" color={colors.textMuted}>
                        {kind.label}
                        {stat.count === 1 ? '' : 's'}
                      </Text>
                    </View>
                  );
                })}
              </View>

              <View style={styles.progressHead}>
                <Text variant="caption" color={colors.textMuted}>
                  {taskTotal
                    ? `${doneCount} of ${taskTotal} task${taskTotal === 1 ? '' : 's'} done`
                    : 'No tasks scheduled'}
                </Text>
                <Text variant="caption" color={colors.textMuted}>
                  {Math.round(progress * 100)}%
                </Text>
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
              </View>

              <Text variant="caption" color={colors.textMuted} style={styles.heroTone}>
                {tone(total)}
              </Text>
            </Card>

            {isEmpty ? (
              <EmptyState
                icon="sunny-outline"
                title="Nothing on the agenda"
                message="Add something with the microphone or quick capture."
                actionLabel="Open voice"
                onAction={() => router.push('/(tabs)/speak')}
                style={styles.empty}
              />
            ) : (
              <>
                {timeline.length ? (
                  <View style={styles.section}>
                    <Text variant="label" color={colors.textMuted}>
                      TIMELINE
                    </Text>
                    <View style={styles.timeline}>
                      {timeline.map((row, index) => {
                        const kind = kindStyle(row.kind);
                        const isNext = index === nextIndex;
                        const isLast = index === timeline.length - 1;
                        const pending =
                          completeMutation.isPending &&
                          completeMutation.variables === row.id;

                        return (
                          <View key={row.key} style={styles.row}>
                            <View style={styles.timeCol}>
                              <Text
                                variant="caption"
                                color={isNext ? colors.accent : colors.textMuted}
                              >
                                {row.at ? formatTime(row.at) : '—'}
                              </Text>
                            </View>

                            <View style={styles.railCol}>
                              {!isLast ? <View style={styles.rail} /> : null}
                              <View
                                style={[
                                  styles.dot,
                                  { borderColor: kind.color },
                                  isNext && { backgroundColor: kind.color },
                                ]}
                              />
                            </View>

                            <View style={styles.cardCol}>
                              <Card
                                style={styles.item}
                                accent={isNext ? kind.color : undefined}
                              >
                                <View style={styles.itemHead}>
                                  <View
                                    style={[
                                      styles.itemIcon,
                                      { backgroundColor: colors.neutralSoft, borderColor: kind.color },
                                    ]}
                                  >
                                    <Ionicons name={kind.icon} size={15} color={kind.color} />
                                  </View>

                                  <View style={styles.itemText}>
                                    <Text variant="body" style={styles.itemTitle}>
                                      {readableText(row.title, 'Untitled')}
                                    </Text>
                                    <Text variant="caption" color={colors.textMuted}>
                                      {isNext ? 'Up next · ' : ''}
                                      {relativeLabel(row.at)}
                                      {row.meta ? ` · ${readableText(row.meta)}` : ''}
                                    </Text>
                                  </View>

                                  {row.kind === 'task' ? (
                                    <PressableScale
                                      onPress={() => completeMutation.mutate(row.id)}
                                      disabled={pending}
                                      accessibilityLabel={`Complete ${readableText(row.title, "Untitled")}`}
                                      style={styles.check}
                                    >
                                      <Ionicons
                                        name={pending ? 'ellipsis-horizontal' : 'ellipse-outline'}
                                        size={24}
                                        color={pending ? colors.textMuted : colors.accent}
                                      />
                                    </PressableScale>
                                  ) : (
                                    <Ionicons
                                      name="time-outline"
                                      size={18}
                                      color={colors.textMuted}
                                    />
                                  )}
                                </View>
                              </Card>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  </View>
                ) : null}

                {doneTasks.length ? (
                  <View style={styles.section}>
                    <Text variant="label" color={colors.textMuted}>
                      COMPLETED
                    </Text>
                    <View style={styles.doneList}>
                      {doneTasks.map((task) => (
                        <View key={task.id} style={styles.doneRow}>
                          <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                          <Text
                            variant="body"
                            color={colors.textMuted}
                            style={styles.doneTitle}
                          >
                            {readableText(task.title, 'Untitled')}
                          </Text>
                          {task.completed_at ? (
                            <Text variant="caption" color={colors.textMuted}>
                              {formatTime(task.completed_at)}
                            </Text>
                          ) : null}
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}
              </>
            )}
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
  title: {
    marginTop: spacing.xs,
  },
  skeleton: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  hero: {
    marginTop: spacing.lg,
    borderRadius: radius.md,
  },
  stats: {
    flexDirection: 'row',
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.neutralSoft,
  },
  statCount: {
    marginTop: spacing.xs,
  },
  progressHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
  },
  progressTrack: {
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.neutralSoft,
    overflow: 'hidden',
    marginTop: spacing.sm,
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.success,
  },
  heroTone: {
    marginTop: spacing.sm,
  },
  empty: {
    marginTop: spacing.lg,
  },
  section: {
    marginTop: spacing.xl,
  },
  timeline: {
    marginTop: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  timeCol: {
    width: 54,
    alignItems: 'flex-end',
    paddingTop: 12,
  },
  railCol: {
    width: 28,
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  rail: {
    position: 'absolute',
    top: 16,
    bottom: -8,
    width: 1,
    backgroundColor: colors.neutralBorder,
  },
  dot: {
    width: 11,
    height: 11,
    borderRadius: radius.pill,
    borderWidth: 2,
    backgroundColor: colors.neutral,
    marginTop: 13,
  },
  cardCol: {
    flex: 1,
    paddingBottom: spacing.sm,
  },
  item: {
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
  },
  itemHead: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemIcon: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: {
    flex: 1,
    marginLeft: spacing.sm,
  },
  itemTitle: {
    marginBottom: 2,
  },
  check: {
    padding: spacing.xs,
    marginLeft: spacing.xs,
  },
  doneList: {
    marginTop: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  doneTitle: {
    flex: 1,
    textDecorationLine: 'line-through',
  },
});