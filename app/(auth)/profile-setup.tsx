import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Button from '../../components/ui/Button';
import { useAuth } from '../../providers/AuthProvider';
import { upsertProfile } from '../../services/profiles';
import { colors, radius, spacing } from '../../constants/theme';

const TIMEZONES = [
  { label: 'UTC', value: 'UTC' },
  { label: 'Europe/Berlin', value: 'Europe/Berlin' },
  { label: 'America/New_York', value: 'America/New_York' },
];

export default function ProfileSetup() {
  const router = useRouter();
  const { user } = useAuth();
  const [displayName, setDisplayName] = useState(user?.user_metadata?.full_name ?? '');
  const [timezone, setTimezone] = useState(TIMEZONES[0].value);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    setError(null);

    if (!user?.id) {
      setError('Your session expired. Sign in again.');
      return;
    }
    if (!displayName.trim()) {
      setError('Enter a display name.');
      return;
    }

    setLoading(true);
    const { error: profileError } = await upsertProfile({
      id: user.id,
      display_name: displayName.trim(),
      timezone,
    });
    setLoading(false);

    if (profileError) {
      setError(profileError.message);
      return;
    }

    router.replace('/(tabs)');
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Text variant="heading">Set up your profile</Text>
        <Text variant="body" color={colors.textMuted} style={styles.sub}>
          Doza uses your timezone to schedule reminders correctly.
        </Text>
      </View>

      <View style={styles.form}>
        <Text variant="label" style={styles.label}>
          Display name
        </Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Sam"
          placeholderTextColor={colors.textMuted}
          value={displayName}
          onChangeText={setDisplayName}
        />

        <Text variant="label" style={styles.label}>
          Timezone
        </Text>
        <View style={styles.timezones}>
          {TIMEZONES.map((tz) => {
            const selected = tz.value === timezone;
            return (
              <Button
                key={tz.value}
                label={tz.label}
                variant={selected ? 'primary' : 'secondary'}
                onPress={() => setTimezone(tz.value)}
                style={styles.timezoneButton}
              />
            );
          })}
        </View>

        {error ? (
          <Text variant="caption" color={colors.danger} style={styles.error}>
            {error}
          </Text>
        ) : null}

        <Button label="Finish setup" onPress={onSubmit} loading={loading} style={styles.submit} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    marginTop: spacing.xxl,
  },
  sub: {
    marginTop: spacing.sm,
  },
  form: {
    marginTop: spacing.xl,
  },
  label: {
    marginBottom: spacing.sm,
  },
  input: {
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    backgroundColor: colors.surface,
    color: colors.text,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.lg,
  },
  timezones: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  timezoneButton: {
    height: 46,
  },
  error: {
    marginBottom: spacing.sm,
  },
  submit: {
    marginTop: spacing.sm,
  },
});