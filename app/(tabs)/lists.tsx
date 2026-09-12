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
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { useAuth } from '../../providers/AuthProvider';
import { createList, deleteList, getLists } from '../../services/lists';
import { readableText } from '../../lib/text';
import { colors, radius, spacing } from '../../constants/theme';

export default function Lists() {
  const router = useRouter();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [draftName, setDraftName] = useState(null);

  const listsQuery = useQuery({
    queryKey: ['lists'],
    queryFn: async () => {
      const { data, error } = await getLists();
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['lists'] });

  const createMutation = useMutation({
    mutationFn: async (name) => {
      const { data, error } = await createList({ user_id: user.id, name });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      invalidate();
      setDraftName(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await deleteList(id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  const lists = listsQuery.data ?? [];

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text variant="title" style={styles.title}>
          Lists
        </Text>

        {listsQuery.isLoading ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : lists.length === 0 ? (
          <Text variant="body" color={colors.textMuted} style={styles.empty}>
            No lists yet.
          </Text>
        ) : (
          <View style={styles.list}>
            {lists.map((list) => (
              <Card
                key={list.id}
                style={styles.item}
                onPress={() => router.push(`/list/${list.id}`)}
              >
                <Text variant="body" style={styles.itemMain}>
                  {readableText(list.name, 'Shopping')}
                </Text>
                <Pressable
                  onPress={() => deleteMutation.mutate(list.id)}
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

        <Button label="New list" onPress={() => setDraftName('')} style={styles.add} />
      </ScrollView>

      <Modal
        visible={draftName !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setDraftName(null)}
      >
        <Pressable style={styles.backdrop} onPress={() => setDraftName(null)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text variant="heading">New list</Text>

            <Text variant="label" style={styles.fieldLabel}>
              Name
            </Text>
            <TextInput
              style={styles.input}
              value={draftName ?? ''}
              onChangeText={setDraftName}
              placeholder="Groceries"
              placeholderTextColor={colors.textMuted}
            />

            <Button
              label="Create"
              onPress={() => createMutation.mutate((draftName ?? '').trim())}
              loading={createMutation.isPending}
              disabled={!(draftName ?? '').trim()}
              style={styles.sheetButton}
            />
            <Button label="Cancel" variant="ghost" onPress={() => setDraftName(null)} />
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
  empty: {
    marginTop: spacing.xl,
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
  sheetButton: {
    marginTop: spacing.lg,
  },
});