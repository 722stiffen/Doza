import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Button from '../../components/ui/Button';
import { useAuth } from '../../providers/AuthProvider';
import { getProfile, updateProfile } from '../../services/profiles';
import { colors, radius, spacing } from '../../constants/theme';

const TIMEZONES = [
  { label: 'UTC', value: 'UTC' },
  { label: 'Europe/Berlin', value: 'Europe/Berlin' },
  { label: 'America/New_York', value: 'America/New_York' },
];

export default function ProfileSettings() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [displayName, setDisplayName] = useState('');
  const [timezone, setTimezone] = useState('UTC');
  const [notice, setNotice] = useState(null);

  const profileQuery = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      const { data, error } = await getProfile(user.id);
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  useEffect(() => {
    const profile = profileQuery.data;
    if (!profile) return;
    setDisplayName(profile.display_name ?? '');
    setTimezone(profile.timezone ?? 'UTC');
  }, [profileQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async (updates: any) => {
      const { error } = await updateProfile(user.id, updates);
      if (error) throw error;
      return null;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile', user?.id] });
      setNotice('Saved.');
    },
    onError: (error) => setNotice(error.message),
  });

  return (
    <Screen padded={false}>
      <View style={styles.content}>
        <Text variant="title" style={styles.title}>
          Profile
        </Text>

        {profileQuery.isLoading ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : (
          <>
            <Text variant="caption" color={colors.textMuted} style={styles.email}>
              {profileQuery.data?.display_name?.trim() || 'Add your name'}
            </Text>

            <Text variant="label" style={styles.label}>
              Display name
            </Text>
            <TextInput
              style={styles.input}
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Your name"
              placeholderTextColor={colors.textMuted}
            />

            <Text variant="label" style={styles.label}>
              Timezone
            </Text>
            <View style={styles.timezones}>
              {TIMEZONES.map((tz) => (
                <Button
                  key={tz.value}
                  label={tz.label}
                  variant={tz.value === timezone ? 'primary' : 'secondary'}
                  onPress={() => setTimezone(tz.value)}
                  style={styles.timezoneButton}
                />
              ))}
            </View>

            {notice ? (
              <Text variant="caption" color={colors.textMuted} style={styles.notice}>
                {notice}
              </Text>
            ) : null}

            <Button
              label="Save changes"
              onPress={() =>
                saveMutation.mutate({
                  display_name: displayName.trim() || null,
                  timezone,
                })
              }
              loading={saveMutation.isPending}
              style={styles.submit}
            />
          </>
        )}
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
  loading: {
    marginTop: spacing.xl,
  },
  email: {
    marginTop: spacing.xs,
  },
  label: {
    marginTop: spacing.lg,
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
  },
  timezones: {
    gap: spacing.sm,
  },
  timezoneButton: {
    height: 46,
  },
  notice: {
    marginTop: spacing.md,
  },
  submit: {
    marginTop: spacing.lg,
  },
});