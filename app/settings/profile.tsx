import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '../../components/ui/Screen';
import AppHeader from '../../components/ui/AppHeader';
import Text from '../../components/ui/Text';
import Button from '../../components/ui/Button';
import InputField from '../../components/ui/InputField';
import PressableScale from '../../components/ui/PressableScale';
import { useAuth } from '../../providers/AuthProvider';
import { getProfile, updateProfile } from '../../services/profiles';
import { validateName } from '../../lib/validation';
import { colors, radius, spacing } from '../../constants/theme';

const TIMEZONES = [
  { label: 'UTC', value: 'UTC' },
  { label: 'Berlin', value: 'Europe/Berlin' },
  { label: 'New York', value: 'America/New_York' },
];

export default function ProfileSettings() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [displayName, setDisplayName] = useState('');
  const [timezone, setTimezone] = useState('UTC');
  const [touched, setTouched] = useState(false);
  const [notice, setNotice] = useState(null);
  const [noticeTone, setNoticeTone] = useState('muted');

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

  // The name is the only editable text field, so it uses the same validator as
  // signup rather than accepting anything.
  const nameCheck = validateName(displayName);
  const nameError = touched && !nameCheck.ok ? nameCheck.message : null;

  const saveMutation = useMutation({
    mutationFn: async (updates: any) => {
      const { error } = await updateProfile(user.id, updates);
      if (error) throw error;
      return null;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile', user?.id] });
      setNotice('Saved.');
      setNoticeTone('success');
    },
    onError: (error) => {
      setNotice(error.message);
      setNoticeTone('danger');
    },
  });

  const onSave = () => {
    setTouched(true);
    setNotice(null);
    if (!nameCheck.ok) return;
    saveMutation.mutate({ display_name: nameCheck.value, timezone });
  };

  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AppHeader title="Profile" subtitle="Your name and timezone." />

        {profileQuery.isLoading ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : (
          <>
            <InputField
              label="Display name"
              icon="person-outline"
              placeholder="Juan Dela Cruz"
              value={displayName}
              onChangeText={setDisplayName}
              onBlur={() => setTouched(true)}
              error={nameError}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              style={styles.field}
            />

            <Text variant="label" color={colors.textMuted} style={styles.label}>
              TIMEZONE
            </Text>
            <Text variant="caption" color={colors.textMuted} style={styles.hint}>
              Used to resolve “tomorrow”, “tonight” and every other relative time
              you speak.
            </Text>

            <View style={styles.timezones}>
              {TIMEZONES.map((tz) => {
                const active = tz.value === timezone;
                return (
                  <PressableScale
                    key={tz.value}
                    onPress={() => setTimezone(tz.value)}
                    style={[styles.tz, active && styles.tzOn]}
                    accessibilityLabel={`Use ${tz.label} time`}
                  >
                    <Text variant="label" color={active ? colors.text : colors.textMuted}>
                      {tz.label}
                    </Text>
                    {active ? (
                      <Ionicons name="checkmark" size={16} color={colors.text} style={styles.tzCheck} />
                    ) : null}
                  </PressableScale>
                );
              })}
            </View>

            {notice ? (
              <View
                style={[
                  styles.banner,
                  noticeTone === 'success' && styles.bannerSuccess,
                  noticeTone === 'danger' && styles.bannerDanger,
                ]}
              >
                <Ionicons
                  name={noticeTone === 'success' ? 'checkmark-circle' : 'alert-circle'}
                  size={18}
                  color={noticeTone === 'success' ? colors.success : colors.danger}
                />
                <Text
                  variant="caption"
                  color={noticeTone === 'success' ? colors.success : colors.danger}
                  style={styles.bannerText}
                >
                  {notice}
                </Text>
              </View>
            ) : null}

            <Button
              label="Save changes"
              onPress={onSave}
              loading={saveMutation.isPending}
              disabled={!nameCheck.ok}
              style={styles.submit}
            />
          </>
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
  loading: {
    marginTop: spacing.xl,
  },
  field: {
    marginTop: spacing.lg,
  },
  label: {
    marginTop: spacing.md,
    marginBottom: spacing.xs,
    marginLeft: spacing.xs,
    letterSpacing: 0.5,
  },
  hint: {
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
  },
  timezones: {
    gap: spacing.sm,
  },
  tz: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  tzOn: {
    borderColor: colors.accent,
    backgroundColor: colors.neutralSoft,
  },
  tzCheck: {
    marginLeft: spacing.sm,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  bannerSuccess: {
    backgroundColor: 'rgba(34,197,94,0.12)',
  },
  bannerDanger: {
    backgroundColor: 'rgba(239,68,68,0.12)',
  },
  bannerText: {
    flex: 1,
  },
  submit: {
    marginTop: spacing.lg,
  },
});