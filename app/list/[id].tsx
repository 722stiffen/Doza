import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Sheet from '../../components/ui/Sheet';
import { useAuth } from '../../providers/AuthProvider';
import { useToast } from '../../providers/ToastProvider';
import {
  createItem,
  deleteItem,
  getItems,
  getList,
  updateItem,
} from '../../services/lists';
import { readableText } from '../../lib/text';
import { colors, radius, spacing } from '../../constants/theme';

export default function ListDetail() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [quickAdd, setQuickAdd] = useState('');
  const [draft, setDraft] = useState(null);

  const listQuery = useQuery({
    queryKey: ['list', id],
    queryFn: async () => {
      const { data, error } = await getList(id);
      if (error) throw error;
      return data;
    },
    enabled: !!user && !!id,
  });

  const itemsQuery = useQuery({
    queryKey: ['items', id],
    queryFn: async () => {
      const { data, error } = await getItems(id);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user && !!id,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['items', id] });
    queryClient.invalidateQueries({ queryKey: ['list', id] });
    queryClient.invalidateQueries({ queryKey: ['lists'] });
    queryClient.invalidateQueries({ queryKey: ['list-items'] });
    queryClient.invalidateQueries({ queryKey: ['shopping-items'] });
    queryClient.invalidateQueries({ queryKey: ['streak'] });
  };

  const addMutation = useMutation({
    mutationFn: async (item: any) => {
      const { error } = await createItem(item);
      if (error) throw error;
      return null;
    },
    onSuccess: () => {
      invalidate();
      setQuickAdd('');
      setDraft(null);
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ itemId, checked }: any) => {
      const { error } = await updateItem(itemId, { checked });
      if (error) throw error;
      return null;
    },
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: async (itemId: any) => {
      const { error } = await deleteItem(itemId);
      if (error) throw error;
      return null;
    },
    onSuccess: invalidate,
  });

  /** Tick off everything that is already in the basket, in one go. */
  const clearPickedMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      for (const itemId of ids) {
        const { error } = await deleteItem(itemId);
        if (error) throw error;
      }
      return null;
    },
    onSuccess: invalidate,
  });

  const items = itemsQuery.data ?? [];

  const { toBuy, picked } = useMemo(() => {
    const open = [];
    const done = [];
    for (const item of items) (item.checked ? done : open).push(item);
    return { toBuy: open, picked: done };
  }, [items]);

  // The column is `name` — the deployed table has no `title`.
  const listName = readableText(listQuery.data?.name, 'Shopping');

  const addItem = (name: string, quantity?: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    addMutation.mutate({
      user_id: user.id,
      list_id: id,
      name: trimmed,
      quantity: quantity?.trim() || null,
    });
  };

  const onQuickAdd = () => addItem(quickAdd);

  const confirmClearPicked = () => {
    Alert.alert(
      'Clear picked up?',
      `${picked.length} ${picked.length === 1 ? 'item' : 'items'} will be removed from this list.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => clearPickedMutation.mutate(picked.map((item) => item.id)),
        },
      ]
    );
  };

  /** Hand the list to whoever is going to the shop. */
  const onShare = async () => {
    const lines = [
      listName,
      '',
      ...toBuy.map((item) => {
        const qty = readableText(item.quantity);
        return `• ${readableText(item.name, 'Item')}${qty ? ` — ${qty}` : ''}`;
      }),
    ];
    if (toBuy.length === 0) lines.push('(nothing left to buy)');

    try {
      await Share.share({ message: lines.join('\n'), title: listName });
    } catch {
      // The user dismissed the share sheet — nothing to report.
    }
  };

  const renderRow = (item: any, checked: boolean) => (
    <Card key={item.id} style={styles.item}>
      <Pressable
        style={styles.checkArea}
        onPress={() => toggleMutation.mutate({ itemId: item.id, checked: !item.checked })}
        accessibilityLabel={`${checked ? 'Uncheck' : 'Check'} ${readableText(item.name, 'item')}`}
      >
        <View style={[styles.checkbox, checked && styles.checkboxOn]}>
          {checked ? <Ionicons name="checkmark" size={14} color={colors.text} /> : null}
        </View>
        <View style={styles.itemMain}>
          <Text variant="body" style={checked ? styles.done : undefined}>
            {readableText(item.name, 'Item')}
          </Text>
          {item.quantity ? (
            <Text variant="caption" color={colors.textMuted}>
              {readableText(item.quantity)}
            </Text>
          ) : null}
        </View>
      </Pressable>

      <Pressable
        onPress={() => deleteMutation.mutate(item.id)}
        style={styles.action}
        hitSlop={8}
        accessibilityLabel={`Delete ${readableText(item.name, 'item')}`}
      >
        <Ionicons name="trash-outline" size={18} color={colors.danger} />
      </Pressable>
    </Card>
  );

  const total = items.length;
  const doneCount = picked.length;
  const pct = total ? Math.round((doneCount / total) * 100) : 0;

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header. Back lives here at the top rather than at the bottom of a
            long list, where it could not be reached without scrolling. */}
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            style={styles.iconButton}
            accessibilityLabel="Back to lists"
          >
            <Ionicons name="chevron-back" size={26} color={colors.text} />
          </Pressable>

          <Text variant="heading" style={styles.headerTitle} numberOfLines={1}>
            {listName}
          </Text>

          <Pressable
            onPress={onShare}
            hitSlop={12}
            style={styles.iconButton}
            accessibilityLabel="Share list"
          >
            <Ionicons name="share-outline" size={22} color={colors.text} />
          </Pressable>
        </View>

        <Text variant="caption" color={colors.textMuted} style={styles.summary}>
          {total === 0
            ? 'Nothing on this list yet'
            : toBuy.length === 0
              ? `All ${total} picked up 🎉`
              : `${toBuy.length} of ${total} left to pick up`}
        </Text>

        {total > 0 ? (
          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                { width: `${pct}%` },
                pct === 100 && { backgroundColor: colors.success },
              ]}
            />
          </View>
        ) : null}

        {/* Quick add — the fastest path to getting something on the list. */}
        <View style={styles.quickRow}>
          <TextInput
            style={[styles.input, styles.quickInput]}
            value={quickAdd}
            onChangeText={setQuickAdd}
            placeholder="Add an item…"
            placeholderTextColor={colors.textMuted}
            onSubmitEditing={onQuickAdd}
            returnKeyType="done"
            blurOnSubmit={false}
          />
          <Pressable
            onPress={onQuickAdd}
            disabled={!quickAdd.trim() || addMutation.isPending}
            style={[styles.quickButton, !quickAdd.trim() && styles.quickButtonOff]}
            accessibilityLabel="Add item"
          >
            <Ionicons name="add" size={22} color={colors.text} />
          </Pressable>
        </View>

        {itemsQuery.isLoading ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : items.length === 0 ? (
          <Text variant="body" color={colors.textMuted} style={styles.empty}>
            Nothing here yet. Type above, or say “add milk to my shopping list”.
          </Text>
        ) : (
          <>
            {toBuy.length ? (
              <View style={styles.section}>
                <Text variant="label" color={colors.textMuted}>
                  TO BUY
                </Text>
                <View style={styles.list}>{toBuy.map((item) => renderRow(item, false))}</View>
              </View>
            ) : null}

            {picked.length ? (
              <View style={styles.section}>
                <View style={styles.sectionHead}>
                  <Text variant="label" color={colors.textMuted}>
                    PICKED UP
                  </Text>
                  <Pressable onPress={confirmClearPicked} hitSlop={8}>
                    <Text variant="caption" color={colors.accent}>
                      Clear
                    </Text>
                  </Pressable>
                </View>
                <View style={styles.list}>{picked.map((item) => renderRow(item, true))}</View>
              </View>
            ) : null}
          </>
        )}

        <Button
          label="Add with quantity"
          variant="secondary"
          onPress={() => setDraft({ name: '', quantity: '' })}
          style={styles.add}
        />
      </ScrollView>

      <Sheet visible={!!draft} onClose={() => setDraft(null)}>
        <Text variant="heading">Add item</Text>

        <Text variant="label" style={styles.fieldLabel}>
          Name
        </Text>
        <TextInput
          style={styles.input}
          value={draft?.name ?? ''}
          onChangeText={(value) => setDraft((prev) => ({ ...prev, name: value }))}
          placeholder="Milk"
          placeholderTextColor={colors.textMuted}
          autoFocus
        />

        <Text variant="label" style={styles.fieldLabel}>
          Quantity
        </Text>
        <TextInput
          style={styles.input}
          value={draft?.quantity ?? ''}
          onChangeText={(value) => setDraft((prev) => ({ ...prev, quantity: value }))}
          placeholder="2 litres"
          placeholderTextColor={colors.textMuted}
        />

        <Button
          label="Add"
          onPress={() => addItem(draft.name, draft.quantity)}
          loading={addMutation.isPending}
          disabled={!(draft?.name ?? '').trim()}
          style={styles.sheetButton}
        />
        <Button label="Cancel" variant="ghost" onPress={() => setDraft(null)} />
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
    marginTop: spacing.md,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summary: {
    marginTop: spacing.sm,
    textAlign: 'center',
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
  quickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  quickInput: {
    flex: 1,
  },
  quickButton: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickButtonOff: {
    backgroundColor: colors.neutralSoft,
  },
  loading: {
    marginTop: spacing.xl,
  },
  empty: {
    marginTop: spacing.xl,
  },
  section: {
    marginTop: spacing.xl,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  checkArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.neutralBorder,
    marginRight: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  itemMain: {
    flex: 1,
  },
  done: {
    textDecorationLine: 'line-through',
    color: colors.textMuted,
  },
  action: {
    padding: spacing.xs,
  },
  add: {
    marginTop: spacing.lg,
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