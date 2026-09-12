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
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { useAuth } from '../../providers/AuthProvider';
import { createItem, deleteItem, getItems, updateItem } from '../../services/lists';
import { readableText } from '../../lib/text';
import { colors, radius, spacing } from '../../constants/theme';

export default function ListDetail() {
  const { id } = useLocalSearchParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(null);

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

  const items = itemsQuery.data ?? [];
  const remaining = items.filter((item) => !item.checked).length;

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text variant="title" style={styles.title}>
          Items
        </Text>
        <Text variant="caption" color={colors.textMuted} style={styles.summary}>
          {items.length === 0
            ? 'Nothing on this list.'
            : `${remaining} of ${items.length} left to pick up`}
        </Text>

        {itemsQuery.isLoading ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : (
          <View style={styles.list}>
            {items.map((item) => (
              <Card key={item.id} style={styles.item}>
                <Pressable
                  style={styles.checkArea}
                  onPress={() =>
                    toggleMutation.mutate({ itemId: item.id, checked: !item.checked })
                  }
                >
                  <View style={[styles.checkbox, item.checked && styles.checkboxOn]} />
                  <View style={styles.itemMain}>
                    <Text
                      variant="body"
                      style={item.checked ? styles.done : undefined}
                    >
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
          label="Add item"
          onPress={() => setDraft({ name: '', quantity: '' })}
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
              onPress={() =>
                addMutation.mutate({
                  user_id: user.id,
                  list_id: id,
                  name: draft.name.trim(),
                  quantity: draft.quantity.trim() || null,
                })
              }
              loading={addMutation.isPending}
              disabled={!(draft?.name ?? '').trim()}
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
  summary: {
    marginTop: spacing.xs,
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
  checkArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.neutralBorder,
    marginRight: spacing.md,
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
  sheetButton: {
    marginTop: spacing.lg,
  },
});