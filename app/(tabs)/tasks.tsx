import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { useAuth } from '../../providers/AuthProvider';
import { completeTask, deleteTask, getTasks, updateTask } from '../../services/tasks';
import { deleteEvent, getEvents } from '../../services/events';
import { deleteReminder, getReminders } from '../../services/reminders';
import { readableText } from '../../lib/text';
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

const KIND_ACCENT = {
  task: colors.accent,
  event: colors.warning,
  reminder: colors.success,
};

function adviceFor(item) {
  if (!item.at) return 'No date set — pick this up whenever.';

  const mins = Math.round((new Date(item.at).getTime() - Date.now()) / 60000);
  const abs = Math.abs(mins);
  const rel =
    abs < 60
      ? `${abs} min`
      : abs < 1440
        ? `${Math.round(abs / 60)} h`
        : `${Math.round(abs / 1440)} d`;
  const when = mins < 0 ? `${rel} ago` : `in ${rel}`;

  if (item.kind === 'task') {
    if (mins < 0) return `Overdue by ${rel}. Reschedule or complete it.`;
    return `Due ${when}.`;
  }
  if (item.kind === 'event') {
    if (mins < 0) return `Started ${rel} ago.`;
    if (abs < 120) return `Starts ${when} — leave a little early.`;
    return `Starts ${when}.`;
  }
  if (mins < 0) return `Was due ${rel} ago.`;
  return `Reminder ${when}.`;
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
    queryClient.invalidateQueries({ queryKey: ['streak'] });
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
    mutationFn: async (item: any) => {
      const { error } =
        item.kind === 'task'
          ? await deleteTask(item.id)
          : item.kind === 'event'
            ? await deleteEvent(item.id)
            : await deleteReminder(item.id);
      if (error) throw error;
      return null;
    },
    onSuccess: () => {
      invalidate();
      close();
    },
  });

  /** Deleting is destructive and irreversible, so always confirm first. */
  const confirmDelete = (item: any) => {
    Alert.alert(
      `Delete ${KIND_LABEL[item.kind].toLowerCase()}?`,
      `"${readableText(item.title, 'Untitled')}" will be removed. This can't be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteMutation.mutate(item) },
      ]
    );
  };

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

  const openItem = (item) => {
    setSelected(item);
    setEditing(false);
    setDraftTitle(readableText(item.title));
    setDraftDue(item.at ? formatDateTimeInput(new Date(item.at)) : '');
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
      // Rows saved by an older parser can hold a serialized action as the
      // title; unwrap it here so the list never prints raw JSON.
      title: readableText(task.title, 'Untitled'),
      at: task.due_at,
      due_at: task.due_at,
      status: task.status,
    })),
    ...(eventsQuery.data ?? []).map((event) => ({
      key: `event-${event.id}`,
      id: event.id,
      kind: 'event',
      title: readableText(event.title, 'Untitled'),
      at: event.starts_at,
      status: null,
    })),
    ...(remindersQuery.data ?? []).map((reminder) => ({
      key: `reminder-${reminder.id}`,
      id: reminder.id,
      kind: 'reminder',
      title: readableText(reminder.title, 'Untitled'),
      at: reminder.remind_at,
      status: null,
    })),
  ];

  const groups = groupItems(items);
  const isLoading = tasksQuery.isLoading || eventsQuery.isLoading || remindersQuery.isLoading;
  const isEmpty = items.length === 0;

  const stats = [
    { kind: 'task', label: KIND_LABEL.task, value: tasksQuery.data?.length ?? 0 },
    { kind: 'event', label: KIND_LABEL.event, value: eventsQuery.data?.length ?? 0 },
    { kind: 'reminder', label: KIND_LABEL.reminder, value: remindersQuery.data?.length ?? 0 },
  ];
  const statsMax = Math.max(1, ...stats.map((s) => s.value));

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text variant="title" style={styles.title}>
          Tasks
        </Text>

        {isLoading ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : isEmpty ? (
          <Text variant="body" color={colors.textMuted} style={styles.empty}>
            Nothing saved yet. Add a task, event or reminder to see it here.
          </Text>
        ) : (
          <>
          <View style={styles.stats}>
            {stats.map((stat) => (
              <View key={stat.kind} style={styles.statRow}>
                <Text variant="caption" color={colors.textMuted} style={styles.statLabel}>
                  {stat.label}
                </Text>
                <View style={styles.statTrack}>
                  <View
                    style={[
                      styles.statBar,
                      {
                        width: `${Math.round((stat.value / statsMax) * 100)}%`,
                        backgroundColor: KIND_ACCENT[stat.kind],
                      },
                    ]}
                  />
                </View>
                <Text variant="caption" style={styles.statValue}>
                  {stat.value}
                </Text>
              </View>
            ))}
          </View>

          {GROUP_ORDER.map((label) => {
            const entries = groups[label] ?? [];
            if (entries.length === 0) return null;
            return (
              <View key={label} style={styles.group}>
                <Text variant="label" color={colors.textMuted}>
                  {label.toUpperCase()}
                </Text>
                <View style={styles.list}>
                  {entries.map((item, index) => (
                    <Card
                      key={item.key}
                      style={styles.item}
                      accent={KIND_ACCENT[item.kind]}
                      index={index}
                      onPress={() => openItem(item)}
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
                        <Text variant="caption" color={KIND_ACCENT[item.kind]}>
                          {adviceFor(item)}
                        </Text>
                      </View>

                      <View style={styles.rowActions}>
                        {item.kind === 'task' && item.status !== 'completed' ? (
                          <Pressable
                            onPress={() => completeMutation.mutate(item.id)}
                            style={styles.action}
                            hitSlop={8}
                            accessibilityLabel={`Complete ${readableText(item.title, "Untitled")}`}
                          >
                            <Ionicons
                              name="checkmark-circle-outline"
                              size={22}
                              color={colors.success}
                            />
                          </Pressable>
                        ) : null}
                        <Pressable
                          onPress={() => confirmDelete(item)}
                          style={styles.action}
                          hitSlop={8}
                          accessibilityLabel={`Delete ${readableText(item.title, "Untitled")}`}
                        >
                          <Ionicons name="trash-outline" size={20} color={colors.danger} />
                        </Pressable>
                      </View>
                    </Card>
                  ))}
                </View>
              </View>
            );
          })}
          </>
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
                  {selected.kind === 'task'
                    ? selected.status === 'completed'
                      ? 'Completed task'
                      : 'Task'
                    : KIND_LABEL[selected.kind]}
                </Text>

                {selected.kind === 'task' && editing ? (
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
                      {readableText(selected.title, 'Untitled')}
                    </Text>
                    <Text variant="caption" color={colors.textMuted}>
                      {selected.at ? formatDateTime(selected.at) : 'No date set'}
                    </Text>
                    <Text
                      variant="caption"
                      color={colors.textMuted}
                      style={styles.detailStatus}
                    >
                      {adviceFor(selected)}
                    </Text>

                    {selected.kind === 'task' ? (
                      <>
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
                      </>
                    ) : null}
                    <Button
                      label="Delete"
                      variant="danger"
                      onPress={() => confirmDelete(selected)}
                      loading={deleteMutation.isPending}
                    />
                    <Button
                      label="Close"
                      variant="ghost"
                      onPress={close}
                      style={selected.kind === 'task' ? undefined : styles.sheetButton}
                    />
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
  stats: {
    marginTop: spacing.lg,
    gap: spacing.xs,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    padding: spacing.md,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statLabel: {
    width: 72,
  },
  statTrack: {
    flex: 1,
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.neutralSoft,
    overflow: 'hidden',
  },
  statBar: {
    height: 8,
    borderRadius: radius.pill,
  },
  statValue: {
    width: 28,
    textAlign: 'right',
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
    paddingHorizontal: spacing.xs,
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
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