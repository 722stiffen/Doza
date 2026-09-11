import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import PressableScale from '../../components/ui/PressableScale';
import { useAuth } from '../../providers/AuthProvider';
import { getTasksForRange } from '../../services/tasks';
import { getEvents } from '../../services/events';
import { getReminders } from '../../services/reminders';
import {
  endOfDay,
  formatHeaderDate,
  formatTime,
  greeting,
  startOfDay,
} from '../../lib/date';
import { colors, radius, spacing } from '../../constants/theme';

export default function Home() {
  const router = useRouter();
  const { user } = useAuth();

  const todayStart = startOfDay().toISOString();
  const todayEnd = endOfDay().toISOString();
  const todayStartMs = new Date(todayStart).getTime();
  const todayEndMs = new Date(todayEnd).getTime();

  const tasksQuery = useQuery({
    queryKey: ['tasks', 'today', todayStart],
    queryFn: async () => {
      const { data, error } = await getTasksForRange(todayStart, todayEnd);
      if (error) throw error;
      return data ?? [];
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
      return data ?? [];
    },
    enabled: !!user,
  });

  const isLoading = tasksQuery.isLoading || eventsQuery.isLoading || remindersQuery.isLoading;
  const tasks = tasksQuery.data ?? [];
  const events = eventsQuery.data ?? [];
  const reminders = remindersQuery.data ?? [];

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text variant="caption" color={colors.textMuted}>
            {formatHeaderDate()}
          </Text>
          <Text variant="title" style={styles.greeting}>
            {greeting()}
          </Text>
        </View>

        <View style={styles.quickRow}>
          <PressableScale style={styles.quickCard} onPress={() => router.push('/day')}>
            <Ionicons name="sunny-outline" size={20} color={colors.accent} />
            <Text variant="label" style={styles.quickLabel}>
              My Day
            </Text>
          </PressableScale>
        </View>

        <View style={styles.section}>
          <Text variant="heading">Today</Text>

          {isLoading ? (
            <ActivityIndicator color={colors.accent} style={styles.loading} />
          ) : tasks.length === 0 && events.length === 0 && reminders.length === 0 ? (
            <EmptyState
              icon="calendar-outline"
              title="Nothing scheduled"
              message="Tap the microphone to add something."
              style={styles.empty}
            />
          ) : (
            <View style={styles.list}>
              {events.map((event) => (
                <Card key={`event-${event.id}`} style={styles.item}>
                  <Text variant="body">{event.title}</Text>
                  <Text variant="caption" color={colors.textMuted}>
                    Event · {formatTime(event.starts_at)}
                  </Text>
                </Card>
              ))}
              {tasks.map((task) => (
                <Card key={`task-${task.id}`} style={styles.item}>
                  <Text variant="body">{task.title}</Text>
                  {task.due_at ? (
                    <Text variant="caption" color={colors.textMuted}>
                      {formatTime(task.due_at)}
                    </Text>
                  ) : null}
                </Card>
              ))}
              {reminders.map((reminder) => (
                <Card key={`reminder-${reminder.id}`} style={styles.item}>
                  <Text variant="body">{reminder.title}</Text>
                  <Text variant="caption" color={colors.textMuted}>
                    Reminder · {formatTime(reminder.remind_at)}
                  </Text>
                </Card>
              ))}
            </View>
          )}
        </View>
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
  quickRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  quickCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
  quickLabel: {
    marginLeft: spacing.xs,
  },
  section: {
    marginTop: spacing.xl,
  },
  loading: {
    marginTop: spacing.lg,
  },
  empty: {
    marginTop: spacing.md,
  },
  list: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  item: {
    borderRadius: radius.md,
  },
});