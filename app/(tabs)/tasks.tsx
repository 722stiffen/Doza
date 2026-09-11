import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Card from '../../components/ui/Card';
import { useAuth } from '../../providers/AuthProvider';
import { completeTask, deleteTask, getTasks } from '../../services/tasks';
import { addDays, endOfDay, formatTime, startOfDay } from '../../lib/date';
import { colors, spacing } from '../../constants/theme';

function groupTasks(tasks) {
  const todayStart = startOfDay();
  const todayEnd = endOfDay();
  const tomorrowStart = startOfDay(addDays(new Date(), 1));
  const tomorrowEnd = endOfDay(addDays(new Date(), 1));

  const groups = { Today: [], Tomorrow: [], Upcoming: [], Someday: [] };

  for (const task of tasks) {
    if (!task.due_at) {
      groups.Someday.push(task);
      continue;
    }
    const due = new Date(task.due_at);
    if (due >= todayStart && due <= todayEnd) {
      groups.Today.push(task);
    } else if (due >= tomorrowStart && due <= tomorrowEnd) {
      groups.Tomorrow.push(task);
    } else {
      groups.Upcoming.push(task);
    }
  }

  return groups;
}

export default function Tasks() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const tasksQuery = useQuery({
    queryKey: ['tasks'],
    queryFn: async () => {
      const { data, error } = await getTasks();
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['tasks'] });

  const completeMutation = useMutation({
    mutationFn: (id) => completeTask(id),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteTask(id),
    onSuccess: invalidate,
  });

  const groups = groupTasks(tasksQuery.data ?? []);

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text variant="title" style={styles.title}>
          Tasks
        </Text>

        {tasksQuery.isLoading ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : (
          Object.entries(groups).map(([label, items]) =>
            items.length === 0 ? null : (
              <View key={label} style={styles.group}>
                <Text variant="label" color={colors.textMuted}>
                  {label.toUpperCase()}
                </Text>
                <View style={styles.list}>
                  {items.map((task) => (
                    <Card key={task.id} style={styles.item}>
                      <View style={styles.itemMain}>
                        <Text
                          variant="body"
                          style={task.status === 'completed' ? styles.done : undefined}
                        >
                          {task.title}
                        </Text>
                        {task.due_at ? (
                          <Text variant="caption" color={colors.textMuted}>
                            {formatTime(task.due_at)}
                          </Text>
                        ) : null}
                      </View>

                      <View style={styles.actions}>
                        <Pressable
                          onPress={() => completeMutation.mutate(task.id)}
                          style={styles.action}
                        >
                          <Text variant="caption" color={colors.success}>
                            Complete
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => deleteMutation.mutate(task.id)}
                          style={styles.action}
                        >
                          <Text variant="caption" color={colors.danger}>
                            Delete
                          </Text>
                        </Pressable>
                      </View>
                    </Card>
                  ))}
                </View>
              </View>
            )
          )
        )}

        {!tasksQuery.isLoading && (tasksQuery.data ?? []).length === 0 ? (
          <Text variant="body" color={colors.textMuted} style={styles.empty}>
            No tasks yet.
          </Text>
        ) : null}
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
  loading: {
    marginTop: spacing.xl,
  },
  group: {
    marginTop: spacing.lg,
  },
  list: {
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemMain: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  done: {
    textDecorationLine: 'line-through',
    color: colors.textMuted,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  action: {
    paddingVertical: spacing.xs,
  },
  empty: {
    marginTop: spacing.xl,
  },
});