import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Sheet from '../../components/ui/Sheet';
import { useAuth } from '../../providers/AuthProvider';
import { createList, deleteList, getAllItems, getLists, updateList } from '../../services/lists';
import { readableText } from '../../lib/text';
import { colors, radius, spacing } from '../../constants/theme';

/** How many item names to show on a card before collapsing to "+N more". */
const PREVIEW_COUNT = 3;

export default function Lists() {
  const router = useRouter();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [draftName, setDraftName] = useState(null);
  const [managed, setManaged] = useState(null);

  const listsQuery = useQuery({
    queryKey: ['lists'],
    queryFn: async () => {
      const { data, error } = await getLists();
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  // Every item, so each list can show its own progress and preview without one
  // request per list. Home keeps its own filtered `['shopping-items']` cache,
  // so this uses a separate key — sharing one would make each overwrite the
  // other.
  const itemsQuery = useQuery({
    queryKey: ['list-items', 'all'],
    queryFn: async () => {
      const { data, error } = await getAllItems();
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['lists'] });
    queryClient.invalidateQueries({ queryKey: ['list-items'] });
    queryClient.invalidateQueries({ queryKey: ['items'] });
    queryClient.invalidateQueries({ queryKey: ['shopping-items'] });
  };

  const createMutation = useMutation({
    mutationFn: async (name: string) => {
      // `name` is the real column. The deployed table has NO `title` column —
      // writing one fails with 42703, which is why Create did nothing.
      const { data, error } = await createList({ user_id: user.id, name });
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      invalidate();
      setDraftName(null);
      // Drop straight into the new list so the next thing you do is add items,
      // rather than tapping the list you just made.
      if (data?.id) router.push(`/list/${data.id}`);
    },
    onError: (error: any) => {
      Alert.alert('Could not create list', error?.message ?? 'Unknown error.');
    },
  });

  const renameMutation = useMutation({
    mutationFn: async ({ id, name }: any) => {
      const { error } = await updateList(id, { name });
      if (error) throw error;
      return null;
    },
    onSuccess: () => {
      invalidate();
      setManaged(null);
    },
    onError: (error: any) => {
      Alert.alert('Could not rename list', error?.message ?? 'Unknown error.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await deleteList(id);
      if (error) throw error;
      return null;
    },
    onSuccess: () => {
      invalidate();
      setManaged(null);
    },
    onError: (error: any) => {
      Alert.alert('Could not delete list', error?.message ?? 'Unknown error.');
    },
  });

  const lists = listsQuery.data ?? [];
  const items = itemsQuery.data ?? [];

  /** Totals per list — one pass for the whole screen. */
  const progressByList = useMemo(() => {
    const map = new Map();
    for (const item of items) {
      const entry = map.get(item.list_id) ?? { total: 0, done: 0 };
      entry.total += 1;
      if (item.checked) entry.done += 1;
      map.set(item.list_id, entry);
    }
    return map;
  }, [items]);

  /** First few unchecked names per list, so a card says what is on it. */
  const previewByList = useMemo(() => {
    const map = new Map();
    for (const item of items) {
      if (item.checked) continue;
      const names = map.get(item.list_id) ?? [];
      if (names.length < PREVIEW_COUNT) names.push(readableText(item.name, 'Item'));
      map.set(item.list_id, names);
    }
    return map;
  }, [items]);

  const totalToBuy = items.filter((item) => !item.checked).length;
  const isLoading = listsQuery.isLoading || itemsQuery.isLoading;

  /** Deleting a list drops all of its items, so always confirm first. */
  const confirmDelete = (list: any) => {
    const name = readableText(list.name, 'this list');
    Alert.alert(
      'Delete list?',
      `"${name}" and everything on it will be removed. This can't be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteMutation.mutate(list.id),
        },
      ]
    );
  };

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text variant="title">Lists</Text>
            <Text variant="caption" color={colors.textMuted} style={styles.summary}>
              {isLoading
                ? 'Loading…'
                : lists.length === 0
                  ? 'Nothing here yet'
                  : `${lists.length} ${lists.length === 1 ? 'list' : 'lists'} · ${
                      totalToBuy === 0 ? 'all picked up' : `${totalToBuy} to buy`
                    }`}
            </Text>
          </View>

          {lists.length > 0 ? (
            <Pressable
              onPress={() => setDraftName('')}
              style={styles.addButton}
              accessibilityLabel="New list"
            >
              <Ionicons name="add" size={26} color={colors.text} />
            </Pressable>
          ) : null}
        </View>

        {isLoading ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : lists.length === 0 ? (
          <EmptyState
            icon="cart-outline"
            title="No lists yet"
            message="Tap New list, or just say “add milk and eggs to my shopping list”."
            actionLabel="New list"
            onAction={() => setDraftName('')}
            style={styles.empty}
          />
        ) : (
          <View style={styles.list}>
            {lists.map((list) => {
              const entry = progressByList.get(list.id) ?? { total: 0, done: 0 };
              const remaining = entry.total - entry.done;
              const pct = entry.total ? Math.round((entry.done / entry.total) * 100) : 0;
              const complete = entry.total > 0 && remaining === 0;
              const preview = previewByList.get(list.id) ?? [];
              const hidden = remaining - preview.length;

              return (
                <Card
                  key={list.id}
                  style={styles.item}
                  onPress={() => router.push(`/list/${list.id}`)}
                >
                  <View style={styles.itemHead}>
                    <View style={styles.itemText}>
                      <Text variant="body" style={styles.itemTitle}>
                        {readableText(list.name, 'Shopping')}
                      </Text>

                      {preview.length ? (
                        <Text variant="caption" color={colors.textMuted} numberOfLines={1}>
                          {preview.join(' · ')}
                          {hidden > 0 ? `  +${hidden} more` : ''}
                        </Text>
                      ) : (
                        <Text variant="caption" color={colors.textMuted}>
                          {entry.total === 0 ? 'Empty — tap to add items' : 'All picked up'}
                        </Text>
                      )}
                    </View>

                    {complete ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={22}
                        color={colors.success}
                        style={styles.doneIcon}
                      />
                    ) : null}

                    <Pressable
                      onPress={() => setManaged({ id: list.id, name: readableText(list.name) })}
                      hitSlop={12}
                      style={styles.menu}
                      accessibilityLabel={`Manage ${readableText(list.name, 'list')}`}
                    >
                      <Ionicons name="ellipsis-horizontal" size={18} color={colors.textMuted} />
                    </Pressable>
                  </View>

                  {entry.total > 0 ? (
                    <View style={styles.track}>
                      <View
                        style={[
                          styles.fill,
                          { width: `${pct}%` },
                          complete && { backgroundColor: colors.success },
                        ]}
                      />
                    </View>
                  ) : null}
                </Card>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Create ------------------------------------------------------------ */}
      <Sheet visible={draftName !== null} onClose={() => setDraftName(null)}>
        <Text variant="heading">New list</Text>
        <Text variant="caption" color={colors.textMuted} style={styles.sheetHint}>
          You will go straight to it so you can start adding items.
        </Text>

        <TextInput
          style={[styles.input, styles.sheetInput]}
          value={draftName ?? ''}
          onChangeText={setDraftName}
          placeholder="Groceries"
          placeholderTextColor={colors.textMuted}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={() => {
            const name = (draftName ?? '').trim();
            if (name) createMutation.mutate(name);
          }}
        />

        <Button
          label="Create list"
          onPress={() => createMutation.mutate((draftName ?? '').trim())}
          loading={createMutation.isPending}
          disabled={!(draftName ?? '').trim()}
          style={styles.sheetButton}
        />
        <Button label="Cancel" variant="ghost" onPress={() => setDraftName(null)} />
      </Sheet>

      {/* Manage ------------------------------------------------------------ */}
      <Sheet visible={!!managed} onClose={() => setManaged(null)}>
        <Text variant="heading">Rename list</Text>

        <TextInput
          style={[styles.input, styles.sheetInput]}
          value={managed?.name ?? ''}
          onChangeText={(value) => setManaged((prev) => ({ ...prev, name: value }))}
          placeholder="Groceries"
          placeholderTextColor={colors.textMuted}
          autoFocus
        />

        <Button
          label="Save name"
          onPress={() => renameMutation.mutate({ id: managed.id, name: managed.name.trim() })}
          loading={renameMutation.isPending}
          disabled={!(managed?.name ?? '').trim()}
          style={styles.sheetButton}
        />
        <Button
          label="Delete list"
          variant="danger"
          onPress={() => confirmDelete(managed)}
          loading={deleteMutation.isPending}
          style={styles.sheetButton}
        />
        <Button label="Cancel" variant="ghost" onPress={() => setManaged(null)} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  headerText: {
    flex: 1,
  },
  summary: {
    marginTop: spacing.xs,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.md,
  },
  loading: {
    marginTop: spacing.xl,
  },
  empty: {
    marginTop: spacing.md,
  },
  list: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  item: {
    paddingVertical: spacing.md,
  },
  itemHead: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemText: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  itemTitle: {
    marginBottom: 2,
  },
  doneIcon: {
    marginRight: spacing.xs,
  },
  menu: {
    padding: spacing.xs,
  },
  track: {
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.neutralSoft,
    overflow: 'hidden',
    marginTop: spacing.sm,
  },
  fill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  sheetHint: {
    marginTop: spacing.xs,
  },
  sheetInput: {
    marginTop: spacing.md,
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