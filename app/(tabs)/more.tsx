import { Alert, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Button from '../../components/ui/Button';
import { useAuth } from '../../providers/AuthProvider';
import { signOut } from '../../services/auth';
import { getProfile } from '../../services/profiles';
import { colors, spacing } from '../../constants/theme';

export default function More() {
  const router = useRouter();
  const { user } = useAuth();

  const profileQuery = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      const { data, error } = await getProfile(user.id);
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  /** Name only — the email address is never shown in the UI. */
  const displayName =
    profileQuery.data?.display_name?.trim() ||
    user?.user_metadata?.full_name?.trim() ||
    'Doza user';

  const onLogOut = async () => {
    const { error } = await signOut();
    if (error) {
      Alert.alert('Sign out failed', error.message);
      return;
    }
    router.replace('/(auth)/welcome');
  };

  return (
    <Screen padded={false}>
      <View style={styles.content}>
        <Text variant="title" style={styles.title}>
          More
        </Text>

        <View style={styles.profile}>
          <Text variant="heading">{displayName}</Text>
        </View>

        <View style={styles.actions}>
          <Button
            label="Profile"
            variant="secondary"
            onPress={() => router.push('/settings/profile')}
          />
          <Button
            label="Notifications"
            variant="secondary"
            onPress={() => router.push('/settings/notifications')}
          />
          <Button
            label="Voice settings"
            variant="secondary"
            onPress={() => router.push('/settings/voice')}
          />
          <Button
            label="Privacy"
            variant="secondary"
            onPress={() => router.push('/settings/privacy')}
          />
          <Button label="Log out" variant="danger" onPress={onLogOut} />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  title: {
    marginTop: spacing.lg,
  },
  profile: {
    marginTop: spacing.xl,
  },
  actions: {
    marginTop: spacing.xl,
    gap: spacing.sm,
  },
});