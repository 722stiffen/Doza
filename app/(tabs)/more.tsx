import { Alert, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Button from '../../components/ui/Button';
import { useAuth } from '../../providers/AuthProvider';
import { signOut } from '../../services/auth';
import { colors, spacing } from '../../constants/theme';

export default function More() {
  const router = useRouter();
  const { user } = useAuth();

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
          <Text variant="label">{user?.email ?? 'Signed out'}</Text>
          <Text variant="caption" color={colors.textMuted} style={styles.muted}>
            {user?.user_metadata?.full_name ?? 'No display name'}
          </Text>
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
  muted: {
    marginTop: spacing.xs,
  },
  actions: {
    marginTop: spacing.xl,
    gap: spacing.sm,
  },
});