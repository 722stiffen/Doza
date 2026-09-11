import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Screen from '../components/ui/Screen';
import Text from '../components/ui/Text';
import Card from '../components/ui/Card';
import Skeleton from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import { useAuth } from '../providers/AuthProvider';
import { getTasksForRange } from '../services/tasks';
import { getEvents } from '../services/events';
import { getReminders } from '../services/reminders';
import { endOfDay, formatHeaderDate, formatTime, startOfDay } from '../lib/date';
import { colors, radius, spacing } from '../constants/theme';

function summarize({ tasks, events, reminders }) {
  const total = tasks.length + events.length + reminders.length;
  if (!total) return 'Your day is clear. Nothing scheduled yet.';

  const count = (n, label) => `${n} ${label}${n === 1 ? '' : 's'}`;
  const parts = [];
  if (tasks.length) parts.push(count(tasks.length, 'task'));
  if (events.length) parts.push(count(events.length, 'event'));
  if (reminders.length) parts.push(count(reminders.length, 'reminder'));

  let tone = ' A light day.';
  if (total >= 6) tone = ' A busy day ahead.';
  else if (total >= 3) tone = ' A steady afternoon.';

  const next = events[0];
  const nextLine = next ? ` Next up: ${next.title} at ${formatTime(next.starts_at)}.` : '';

  return `You have ${parts.join(', ')} today.${tone}${nextLine}`;
}

export default function MyDay() {
  const router = useRouter();
  const { user } = useAuth();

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
  const isEmpty = !tasks.length && !events.length && !reminders.length;

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text variant="caption" color={colors.textMuted}>
          {formatHeaderDate()}
        </Text>
        <Text variant="title" style={styles.title}>
          My Day
        </Text>

        {isLoading ? (
          <View style={styles.skeleton}>
            <Skeleton height={96} />
            <Skeleton height={72} />
            <Skeleton height={72} />
          </View>
        ) : (
          <>
            <Card style={styles.summary}>
              <Text variant="body">{summarize({ tasks, events, reminders })}</Text>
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
                {events.length ? (
                  <View style={styles.section}>
                    <Text variant="label" color={colors.textMuted}>
                      SCHEDULE
                    </Text>
                    <View style={styles.list}>
                      {events.map((event) => (
                        <Card key={event.id} style={styles.item}>
                          <Text variant="body">{event.title}</Text>
                          <Text variant="caption" color={colors.textMuted}>
                            {formatTime(event.starts_at)}
                            {event.location ? ` · ${event.location}` : ''}
                          </Text>
                        </Card>
                      ))}
                    </View>
                  </View>
                ) : null}

                {tasks.length ? (
                  <View style={styles.section}>
                    <Text variant="label" color={colors.textMuted}>
                      TASKS
                    </Text>
                    <View style={styles.list}>
                      {tasks.map((task) => (
                        <Card key={task.id} style={styles.item}>
                          <Text variant="body">{task.title}</Text>
                          {task.due_at ? (
                            <Text variant="caption" color={colors.textMuted}>
                              {formatTime(task.due_at)}
                            </Text>
                          ) : null}
                        </Card>
                      ))}
                    </View>
                  </View>
                ) : null}

                {reminders.length ? (
                  <View style={styles.section}>
                    <Text variant="label" color={colors.textMuted}>
                      REMINDERS
                    </Text>
                    <View style={styles.list}>
                      {reminders.map((reminder) => (
                        <Card key={reminder.id} style={styles.item}>
                          <Text variant="body">{reminder.title}</Text>
                          <Text variant="caption" color={colors.textMuted}>
                            {formatTime(reminder.remind_at)}
                          </Text>
                        </Card>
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
  title: {
    marginTop: spacing.xs,
  },
  skeleton: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  summary: {
    marginTop: spacing.lg,
    borderRadius: radius.md,
  },
  empty: {
    marginTop: spacing.lg,
  },
  section: {
    marginTop: spacing.xl,
  },
  list: {
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  item: {
    borderRadius: radius.md,
  },
});