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
import Screen from '../components/ui/Screen';
import Text from '../components/ui/Text';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import { useAuth } from '../providers/AuthProvider';
import { createNote, deleteNote, getNotes, updateNote } from '../services/notes';
import { readableText } from '../lib/text';
import { colors, radius, spacing } from '../constants/theme';

export default function Notes() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(null);

  const notesQuery = useQuery({
    queryKey: ['notes'],
    queryFn: async () => {
      const { data, error } = await getNotes();
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['notes'] });

  const saveMutation = useMutation({
    mutationFn: async ({ id, body }: any) => {
      const { error } = id
        ? await updateNote(id, { body })
        : await createNote({ user_id: user.id, body });
      if (error) throw error;
      return null;
    },
    onSuccess: () => {
      invalidate();
      setDraft(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: any) => {
      const { error } = await deleteNote(id);
      if (error) throw error;
      return null;
    },
    onSuccess: () => {
      invalidate();
      setDraft(null);
    },
  });

  const notes = notesQuery.data ?? [];

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text variant="title" style={styles.title}>
          Notes
        </Text>

        {notesQuery.isLoading ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : notes.length === 0 ? (
          <Text variant="body" color={colors.textMuted} style={styles.empty}>
            No notes yet.
          </Text>
        ) : (
          <View style={styles.list}>
            {notes.map((note) => (
              <Card
                key={note.id}
                onPress={() => setDraft({ id: note.id, body: note.body })}
              >
                <Text variant="body" numberOfLines={4}>
                  {readableText(note.body, 'Untitled note')}
                </Text>
                <Text variant="caption" color={colors.textMuted} style={styles.date}>
                  {new Date(note.created_at).toLocaleDateString()}
                </Text>
              </Card>
            ))}
          </View>
        )}

        <Button
          label="New note"
          onPress={() => setDraft({ id: null, body: '' })}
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
            <Text variant="heading">{draft?.id ? 'Edit note' : 'New note'}</Text>

            <TextInput
              style={[styles.input, styles.body]}
              value={draft?.body ?? ''}
              onChangeText={(value) => setDraft((prev) => ({ ...prev, body: value }))}
              placeholder="Write something…"
              placeholderTextColor={colors.textMuted}
              multiline
              textAlignVertical="top"
            />

            <Button
              label="Save"
              onPress={() =>
                saveMutation.mutate({ id: draft?.id ?? null, body: (draft?.body ?? '').trim() })
              }
              loading={saveMutation.isPending}
              disabled={!(draft?.body ?? '').trim()}
              style={styles.sheetButton}
            />

            {draft?.id ? (
              <Button
                label="Delete"
                variant="danger"
                onPress={() => deleteMutation.mutate(draft.id)}
                loading={deleteMutation.isPending}
                style={styles.sheetButton}
              />
            ) : null}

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
  date: {
    marginTop: spacing.sm,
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
  input: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    backgroundColor: colors.neutralSoft,
    color: colors.text,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  body: {
    marginTop: spacing.md,
    minHeight: 160,
  },
  sheetButton: {
    marginTop: spacing.md,
  },
});