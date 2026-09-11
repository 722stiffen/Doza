import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Card from '../../components/ui/Card';
import { useAuth } from '../../providers/AuthProvider';
import { getLists } from '../../services/lists';
import { colors, spacing } from '../../constants/theme';

export default function Lists() {
  const { user } = useAuth();

  const listsQuery = useQuery({
    queryKey: ['lists'],
    queryFn: async () => {
      const { data, error } = await getLists();
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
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
              <Card key={list.id}>
                <Text variant="body">{list.name}</Text>
              </Card>
            ))}
          </View>
        )}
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
  list: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  empty: {
    marginTop: spacing.xl,
  },
});