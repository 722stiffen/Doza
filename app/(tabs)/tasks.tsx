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

const GROUP_ORDER = [
  'Overdue',
  'Today',
  'Tomorrow',
  'This week',
  'Next week',
  'This month',
  'Later',
  'Someday',
];

function groupItems(items) {
  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);
  const tomorrowEnd = endOfDay(addDays(now, 1));

  // Week starts on Monday.
  const weekdayIndex = (now.getDay() + 6) % 7; // 0 = Monday, 6 = Sunday
  const thisWeekEnd = endOfDay(addDays(now, 6 - weekdayIndex));
  const nextWeekStart = startOfDay(addDays(thisWeekEnd, 1));
  const nextWeekEnd = endOfDay(addDays(nextWeekStart, 6));
  const thisMonthEnd = endOfDay(new Date(now.getFullYear(), now.getMonth() + 1, 0));

  const groups = {
    Overdue: [],
    Today: [],
    Tomorrow: [],
    'This week': [],
    'Next week': [],
    'This month': [],
    Later: [],
    Someday: [],
  };

  for (const item of items) {
    if (!item.at) {
      groups.Someday.push(item);
      continue;
    }

    const at = new Date(item.at);

    // Only tasks can be overdue; past events/reminders just fall into Today.
    if (item.kind === 'task' && at < todayStart) {
      groups.Overdue.push(item);
    } else if (at <= todayEnd) {
      groups.Today.push(item);
    } else if (at <= tomorrowEnd) {
      groups.Tomorrow.push(item);
    } else if (at <= thisWeekEnd) {
      groups['This week'].push(item);
    } else if (at <= nextWeekEnd) {
      groups['Next week'].push(item);
    } else if (at <= thisMonthEnd) {
      groups['This month'].push(item);
    } else {
      groups.Later.push(item);
    }
  }

  return groups;
}

const KIND_LABEL = { task: 'Task', event: 'Event', reminder: 'Reminder' };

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

  const items = [
    ...(tasksQuery.data ?? []).map((task) => ({
      key: `task-${task.id}`,
      id: task.id,
      kind: 'task',
      title: task.title,
      at: task.due_at,
      status: task.status,
    })),
    ...(eventsQuery.data ?? []).map((event) => ({
      key: `event-${event.id}`,
      id: event.id,
      kind: 'event',
      title: event.title,
      at: event.starts_at,
      status: null,
    })),
    ...(remindersQuery.data ?? []).map((reminder) => ({
      key: `reminder-${reminder.id}`,
      id: reminder.id,
      kind: 'reminder',
      title: reminder.title,
      at: reminder.remind_at,
      status: null,
    })),
  ];

  const groups = groupItems(items);
  const isLoading = tasksQuery.isLoading || eventsQuery.isLoading || remindersQuery.isLoading;
  const isEmpty = items.length === 0;

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text variant="title" style={styles.title}>
          Tasks
        </Text>

        {isLoading ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : (
          GROUP_ORDER.map((label) => {
            const entries = groups[label] ?? [];
            if (entries.length === 0) return null;
            return (
              <View key={label} style={styles.group}>
                <Text variant="label" color={colors.textMuted}>
                  {label.toUpperCase()}
                </Text>
                <View style={styles.list}>
                  {entries.map((item) => (
                    <Card
                      key={item.key}
                      style={styles.item}
                      onPress={item.kind === 'task' ? () => openTask(item) : undefined}
                    >
                      <View style={styles.itemMain}>
                        <Text
                          variant="body"
                          style={item.status === 'completed' ? styles.done : undefined}
                        >
                          {item.title}
                        </Text>
                        <Text variant="caption" color={colors.textMuted}>
                          {item.at
                            ? `${KIND_LABEL[item.kind]} · ${formatDateTime(item.at)}`
                            : KIND_LABEL[item.kind]}
                        </Text>
                      </View>

                      {item.kind === 'task' ? (
                        <Pressable
                          onPress={() => completeMutation.mutate(item.id)}
                          style={styles.action}
                        >
                          <Text variant="caption" color={colors.success}>
                            Complete
                          </Text>
                        </Pressable>
                      ) : null}
                    </Card>
                  ))}
                </View>
              </View>
            );
          })
        )}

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