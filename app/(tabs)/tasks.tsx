import { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { useAuth } from '../../providers/AuthProvider';
import { completeTask, deleteTask, getTasks, updateTask } from '../../services/tasks';
import { getEvents } from '../../services/events';
import { getReminders } from '../../services/reminders';
import {
  addDays,
  endOfDay,
  formatDateTime,
  formatDateTimeInput,
  formatTime,
  parseDateTime,
  startOfDay,
} from '../../lib/date';
import { colors, radius, spacing } from '../../constants/theme';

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
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDue, setDraftDue] = useState('');

  const tasksQuery = useQuery({
    queryKey: ['tasks'],
    queryFn: async () => {
      const { data, error } = await getTasks();
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const eventsQuery = useQuery({
    queryKey: ['events'],
    queryFn: async () => {
      const { data, error } = await getEvents();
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

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
    queryClient.invalidateQueries({ queryKey: ['events'] });
    queryClient.invalidateQueries({ queryKey: ['reminders'] });
  };

  const close = () => {
    setSelected(null);
    setEditing(false);
  };

  const completeMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await completeTask(id);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidate();
      close();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await deleteTask(id);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidate();
      close();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Record<string, unknown> }) => {
      const { error } = await updateTask(id, updates);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidate();
      close();
    },
  });

  const snoozeMutation = useMutation({
    mutationFn: async (task: { id: string; due_at: string | null }) => {
      const base = task.due_at ? new Date(task.due_at) : new Date();
      const next = addDays(base, 1);
      const { error } = await updateTask(task.id, { due_at: next.toISOString() });
      if (error) throw error;
    },
    onSuccess: () => {
      invalidate();
      close();
    },
  });

  const openTask = (task) => {
    setSelected(task);
    setEditing(false);
    setDraftTitle(task.title ?? '');
    setDraftDue(task.due_at ? formatDateTimeInput(new Date(task.due_at)) : '');
  };

  const onSave = () => {
    if (!selected) return;
    const trimmed = draftTitle.trim();
    if (!trimmed) return;
    const parsed = parseDateTime(draftDue);
    if (draftDue.trim() && !parsed) return;
    updateMutation.mutate({
      id: selected.id,
      updates: { title: trimmed, due_at: parsed ? parsed.toISOString() : null },
    });
  };

  const groups = groupTasks(tasksQuery.data ?? []);
  const events = eventsQuery.data ?? [];
  const reminders = remindersQuery.data ?? [];
  const isLoading = tasksQuery.isLoading || eventsQuery.isLoading || remindersQuery.isLoading;
  const isEmpty =
    (tasksQuery.data ?? []).length === 0 && events.length === 0 && reminders.length === 0;

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text variant="title" style={styles.title}>
          Tasks
        </Text>

        {isLoading ? (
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
                    <Card
                      key={task.id}
                      style={styles.item}
                      onPress={() => openTask(task)}
                    >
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

                      <Pressable
                        onPress={() => completeMutation.mutate(task.id)}
                        style={styles.action}
                      >
                        <Text variant="caption" color={colors.success}>
                          Complete
                        </Text>
                      </Pressable>
                    </Card>
                  ))}
                </View>
              </View>
            )
          )
        )}

        {events.length ? (
          <View style={styles.group}>
            <Text variant="label" color={colors.textMuted}>
              UPCOMING EVENTS
            </Text>
            <View style={styles.list}>
              {events.map((event) => (
                <Card key={`event-${event.id}`} style={styles.item}>
                  <View style={styles.itemMain}>
                    <Text variant="body">{event.title}</Text>
                    <Text variant="caption" color={colors.textMuted}>
                      {formatDateTime(event.starts_at)}
                    </Text>
                  </View>
                </Card>
              ))}
            </View>
          </View>
        ) : null}

        {reminders.length ? (
          <View style={styles.group}>
            <Text variant="label" color={colors.textMuted}>
              REMINDERS
            </Text>
            <View style={styles.list}>
              {reminders.map((reminder) => (
                <Card key={`reminder-${reminder.id}`} style={styles.item}>
                  <View style={styles.itemMain}>
                    <Text variant="body">{reminder.title}</Text>
                    <Text variant="caption" color={colors.textMuted}>
                      {formatDateTime(reminder.remind_at)}
                    </Text>
                  </View>
                </Card>
              ))}
            </View>
          </View>
        ) : null}

        {tasksQuery.isError || eventsQuery.isError || remindersQuery.isError ? (
          <Text variant="body" color={colors.danger} style={styles.empty}>
            {(tasksQuery.error ?? eventsQuery.error ?? remindersQuery.error)?.message ??
              'Could not load your items.'}
          </Text>
        ) : !isLoading && isEmpty ? (
          <Text variant="body" color={colors.textMuted} style={styles.empty}>
            Nothing saved yet.
          </Text>
        ) : null}
      </ScrollView>

      <Modal
        visible={!!selected}
        transparent
        animationType="slide"
        onRequestClose={close}
      >
        <Pressable style={styles.backdrop} onPress={close}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            {selected ? (
              <>
                <Text variant="heading">
                  {selected.status === 'completed' ? 'Completed task' : 'Task'}
                </Text>

                {editing ? (
                  <>
                    <Text variant="label" style={styles.fieldLabel}>
                      Title
                    </Text>
                    <TextInput
                      style={styles.input}
                      value={draftTitle}
                      onChangeText={setDraftTitle}
                      placeholder="Task title"
                      placeholderTextColor={colors.textMuted}
                    />

                    <Text variant="label" style={styles.fieldLabel}>
                      Due (YYYY-MM-DD HH:MM)
                    </Text>
                    <TextInput
                      style={styles.input}
                      value={draftDue}
                      onChangeText={setDraftDue}
                      placeholder="2026-01-31 09:00"
                      placeholderTextColor={colors.textMuted}
                      autoCapitalize="none"
                    />

                    <Button
                      label="Save"
                      onPress={onSave}
                      loading={updateMutation.isPending}
                      disabled={!draftTitle.trim()}
                      style={styles.sheetButton}
                    />
                    <Button
                      label="Cancel"
                      variant="ghost"
                      onPress={() => setEditing(false)}
                    />
                  </>
                ) : (
                  <>
                    <Text variant="body" style={styles.detailTitle}>
                      {selected.title}
                    </Text>
                    <Text variant="caption" color={colors.textMuted}>
                      {selected.due_at ? formatDateTime(selected.due_at) : 'No due date'}
                    </Text>
                    <Text
                      variant="caption"
                      color={colors.textMuted}
                      style={styles.detailStatus}
                    >
                      {selected.status === 'completed' ? 'Completed' : 'Open'}
                    </Text>

                    <Button
                      label="Complete"
                      onPress={() => completeMutation.mutate(selected.id)}
                      loading={completeMutation.isPending}
                      style={styles.sheetButton}
                    />
                    <Button
                      label="Edit"
                      variant="secondary"
                      onPress={() => setEditing(true)}
                    />
                    <Button
                      label="Snooze 1 day"
                      variant="secondary"
                      onPress={() => snoozeMutation.mutate(selected)}
                      loading={snoozeMutation.isPending}
                    />
                    <Button
                      label="Delete"
                      variant="danger"
                      onPress={() => deleteMutation.mutate(selected.id)}
                      loading={deleteMutation.isPending}
                    />
                    <Button label="Close" variant="ghost" onPress={close} />
                  </>
                )}
              </>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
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
  action: {
    paddingVertical: spacing.xs,
  },
  empty: {
    marginTop: spacing.xl,
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  fieldLabel: {
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  input: {
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    backgroundColor: colors.neutralSoft,
    color: colors.text,
    paddingHorizontal: spacing.md,
  },
  sheetButton: {
    marginTop: spacing.lg,
  },
  detailTitle: {
    marginTop: spacing.sm,
  },
  detailStatus: {
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
});