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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '../components/ui/Screen';
import Text from '../components/ui/Text';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import { useAuth } from '../providers/AuthProvider';
import { createEvent, deleteEvent, getEvents } from '../services/events';
import { formatDateTime, formatDateTimeInput, parseDateTime } from '../lib/date';
import { readableText } from '../lib/text';
import { colors, radius, spacing } from '../constants/theme';

const newDraft = () => ({
  title: '',
  location: '',
  startsAt: formatDateTimeInput(new Date()),
  endsAt: '',
});

export default function Events() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState(null);

  const eventsQuery = useQuery({
    queryKey: ['events'],
    queryFn: async () => {
      const { data, error: queryError } = await getEvents();
      if (queryError) throw queryError;
      return data ?? [];
    },
    enabled: !!user,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['events'] });

  const createMutation = useMutation({
    mutationFn: async (event: any) => {
      const { data, error: mutationError } = await createEvent(event);
      if (mutationError) throw mutationError;
      return data;
    },
    onSuccess: () => {
      invalidate();
      setDraft(null);
      setError(null);
    },
    onError: (mutationError) => setError(mutationError.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: any) => {
      const { error: mutationError } = await deleteEvent(id);
      if (mutationError) throw mutationError;
      return null;
    },
    onSuccess: invalidate,
  });

  const onSubmit = () => {
    setError(null);

    if (!draft.title.trim()) {
      Alert.alert('Missing title', 'An event needs a title.');
      return;
    }

    const startsAt = parseDateTime(draft.startsAt);
    if (!startsAt) {
      Alert.alert('Invalid start', 'Use the format YYYY-MM-DD HH:MM.');
      return;
    }

    const endsAt = draft.endsAt ? parseDateTime(draft.endsAt) : null;
    if (draft.endsAt && !endsAt) {
      Alert.alert('Invalid end', 'Use the format YYYY-MM-DD HH:MM.');
      return;
    }

    createMutation.mutate({
      user_id: user.id,
      title: draft.title.trim(),
      location: draft.location.trim() || null,
      starts_at: startsAt.toISOString(),
      ends_at: endsAt ? endsAt.toISOString() : null,
    });
  };

  const events = eventsQuery.data ?? [];

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text variant="title" style={styles.title}>
          Events
        </Text>

        {eventsQuery.isLoading ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : events.length === 0 ? (
          <Text variant="body" color={colors.textMuted} style={styles.empty}>
            No events yet.
          </Text>
        ) : (
          <View style={styles.list}>
            {events.map((event) => (
              <Card key={event.id} style={styles.item}>
                <View style={styles.itemMain}>
                  <Text variant="body">{readableText(event.title, 'Untitled')}</Text>
                  <Text variant="caption" color={colors.textMuted}>
                    {formatDateTime(event.starts_at)}
                  </Text>
                  {event.location ? (
                    <Text variant="caption" color={colors.textMuted}>
                      {readableText(event.location)}
                    </Text>
                  ) : null}
                </View>
                <Pressable
                  onPress={() => deleteMutation.mutate(event.id)}
                  style={styles.action}
                >
                  <Text variant="caption" color={colors.danger}>
                    Delete
                  </Text>
                </Pressable>
              </Card>
            ))}
          </View>
        )}

        <Button
          label="New event"
          onPress={() => {
            setDraft(newDraft());
            setError(null);
          }}
          style={styles.add}
        />
      </ScrollView>

      <Modal
        visible={!!draft}
        transparent
        animationType="slide"
        onRequestClose={() => setDraft(null)}
      >
        <Pressable style={styles.backdrop} onPress={() => setDraft(null)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text variant="heading">New event</Text>

            <Text variant="label" style={styles.fieldLabel}>
              Title
            </Text>
            <TextInput
              style={styles.input}
              value={draft?.title ?? ''}
              onChangeText={(value) => setDraft((prev) => ({ ...prev, title: value }))}
              placeholder="Dentist"
              placeholderTextColor={colors.textMuted}
            />

            <Text variant="label" style={styles.fieldLabel}>
              Location
            </Text>
            <TextInput
              style={styles.input}
              value={draft?.location ?? ''}
              onChangeText={(value) => setDraft((prev) => ({ ...prev, location: value }))}
              placeholder="Optional"
              placeholderTextColor={colors.textMuted}
            />

            <Text variant="label" style={styles.fieldLabel}>
              Starts
            </Text>
            <TextInput
              style={styles.input}
              value={draft?.startsAt ?? ''}
              onChangeText={(value) => setDraft((prev) => ({ ...prev, startsAt: value }))}
              placeholder="YYYY-MM-DD HH:MM"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
            />

            <Text variant="label" style={styles.fieldLabel}>
              Ends
            </Text>
            <TextInput
              style={styles.input}
              value={draft?.endsAt ?? ''}
              onChangeText={(value) => setDraft((prev) => ({ ...prev, endsAt: value }))}
              placeholder="Optional"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
            />

            {error ? (
              <Text variant="caption" color={colors.danger} style={styles.error}>
                {error}
              </Text>
            ) : null}

            <Button
              label="Save event"
              onPress={onSubmit}
              loading={createMutation.isPending}
              style={styles.sheetButton}
            />
            <Button label="Cancel" variant="ghost" onPress={() => setDraft(null)} />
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
  empty: {
    marginTop: spacing.xl,
  },
  list: {
    marginTop: spacing.lg,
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
  action: {
    paddingVertical: spacing.xs,
  },
  add: {
    marginTop: spacing.lg,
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
  error: {
    marginTop: spacing.sm,
  },
  sheetButton: {
    marginTop: spacing.lg,
  },
});