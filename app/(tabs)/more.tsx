import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import SettingsRow from '../../components/ui/SettingsRow';
import PressableScale from '../../components/ui/PressableScale';
import { useAuth } from '../../providers/AuthProvider';
import { signOut } from '../../services/auth';
import { getProfile } from '../../services/profiles';
import { readableText } from '../../lib/text';
import { colors, radius, spacing } from '../../constants/theme';

/** "Juan Dela Cruz" -> "JD". Falls back to a single letter, then a dot. */
function initials(name) {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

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

  // Name only — the email address is never shown in the UI.
  const displayName = readableText(
    profileQuery.data?.display_name || user?.user_metadata?.full_name,
    'Doza user'
  );
  const timezone = readableText(profileQuery.data?.timezone);

  /**
   * Signing out drops the local session and returns to the welcome screen, so
   * it asks first — it was previously a single unguarded tap.
   */
  const onLogOut = () => {
    Alert.alert('Log out?', 'You will need to sign in again to get back to your data.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: async () => {
          const { error } = await signOut();
          if (error) {
            Alert.alert('Sign out failed', error.message);
            return;
          }
          router.replace('/(auth)/welcome');
        },
      },
    ]);
  };

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text variant="title" style={styles.title}>
          More
        </Text>

        {/* Identity card — the one place your own details are shown. */}
        <PressableScale
          onPress={() => router.push('/settings/profile')}
          style={styles.profileCard}
          accessibilityLabel="Open profile settings"
        >
          <View style={styles.avatar}>
            <Text variant="heading" color={colors.accent}>
              {initials(displayName)}
            </Text>
          </View>

          <View style={styles.profileText}>
            <Text variant="heading" numberOfLines={1}>
              {displayName}
            </Text>
            <Text variant="caption" color={colors.textMuted} numberOfLines={1}>
              {timezone ? `Timezone · ${timezone}` : 'Tap to set up your profile'}
            </Text>
          </View>

          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </PressableScale>

        <Text variant="label" color={colors.textMuted} style={styles.groupLabel}>
          SETTINGS
        </Text>
        <View style={styles.group}>
          <SettingsRow
            icon="person-outline"
            label="Profile"
            description="Your name and timezone"
            onPress={() => router.push('/settings/profile')}
          />
          <SettingsRow
            icon="notifications-outline"
            label="Notifications"
            description="Reminders, digest and sound"
            tint={colors.warning}
            onPress={() => router.push('/settings/notifications')}
          />
          <SettingsRow
            icon="mic-outline"
            label="Voice"
            description="Language and how captures are saved"
            tint={colors.success}
            onPress={() => router.push('/settings/voice')}
          />
          <SettingsRow
            icon="lock-closed-outline"
            label="Privacy"
            description="What is stored, and where"
            tint={colors.accentMuted}
            last
            onPress={() => router.push('/settings/privacy')}
          />
        </View>

        <Text variant="label" color={colors.textMuted} style={styles.groupLabel}>
          ACCOUNT
        </Text>
        <View style={styles.group}>
          <SettingsRow
            icon="log-out-outline"
            label="Log out"
            danger
            chevron={false}
            last
            onPress={onLogOut}
          />
        </View>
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
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    padding: spacing.md,
    marginTop: spacing.lg,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.neutralSoft,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileText: {
    flex: 1,
    marginLeft: spacing.md,
    paddingRight: spacing.sm,
  },
  groupLabel: {
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
    letterSpacing: 0.5,
  },
  group: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    overflow: 'hidden',
  },
});