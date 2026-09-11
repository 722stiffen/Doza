import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Card from '../../components/ui/Card';
import { useAuth } from '../../providers/AuthProvider';
import { getTasksForRange } from '../../services/tasks';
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

  const tasksQuery = useQuery({
    queryKey: ['tasks', 'today', todayStart],
    queryFn: async () => {
      const { data, error } = await getTasksForRange(todayStart, todayEnd);
      if (error) throw error;
      return data ?? [];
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

  const isLoading = tasksQuery.isLoading || remindersQuery.isLoading;
  const tasks = tasksQuery.data ?? [];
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

        <Pressable style={styles.mic} onPress={() => router.push('/speak')}>
          <View style={styles.micInner}>
            <View style={styles.micDot} />
          </View>
          <Text variant="label" color={colors.textMuted} style={styles.micLabel}>
            Tap to speak
          </Text>
        </Pressable>

        <View style={styles.section}>
          <Text variant="heading">Today</Text>

          {isLoading ? (
            <ActivityIndicator color={colors.accent} style={styles.loading} />
          ) : tasks.length === 0 && reminders.length === 0 ? (
            <Card style={styles.empty}>
              <Text variant="body" color={colors.textMuted}>
                Nothing scheduled. Tap the microphone to add something.
              </Text>
            </Card>
          ) : (
            <View style={styles.list}>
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
  mic: {
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  micInner: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.text,
  },
  micLabel: {
    marginTop: spacing.sm,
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