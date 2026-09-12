import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../../components/ui/Screen';
import AppHeader from '../../components/ui/AppHeader';
import Text from '../../components/ui/Text';
import Button from '../../components/ui/Button';
import { PREF_KEYS, clearPrefs } from '../../lib/prefs';
import { colors, radius, spacing } from '../../constants/theme';

/** One explanatory block: icon, heading, body. */
function Section({ icon, title, body, tint = colors.accent }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View style={[styles.iconWrap, { backgroundColor: `${tint}22`, borderColor: `${tint}55` }]}>
          <Ionicons name={icon} size={17} color={tint} />
        </View>
        <Text variant="label" style={styles.cardTitle}>
          {title}
        </Text>
      </View>
      <Text variant="body" color={colors.textMuted} style={styles.cardBody}>
        {body}
      </Text>
    </View>
  );
}

export default function PrivacySettings() {
  const onClear = () => {
    Alert.alert(
      'Clear local preferences?',
      'Notification and voice settings on this device will be reset to their defaults.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            await clearPrefs([PREF_KEYS.notifications, PREF_KEYS.voice]);
            Alert.alert('Cleared', 'Local preferences were removed from this device.');
          },
        },
      ]
    );
  };

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <AppHeader title="Privacy" subtitle="What Doza stores, and where." />

        <View style={styles.sections}>
          <Section
            icon="shield-checkmark-outline"
            title="Your data"
            body="Tasks, events, reminders, lists and notes live in your own Doza account and are readable only by you. Row level security enforces this at the database."
          />
          <Section
            icon="mic-outline"
            title="Voice recordings"
            body="Transcripts are saved to your account so you can review what was understood. Raw audio is never uploaded."
            tint={colors.success}
          />
          <Section
            icon="phone-portrait-outline"
            title="On this device"
            body="Notification and voice preferences are kept locally, and are cleared when you sign out."
            tint={colors.warning}
          />
        </View>

        <Button
          label="Clear local preferences"
          variant="secondary"
          onPress={onClear}
          style={styles.button}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  sections: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    padding: spacing.md,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    marginLeft: spacing.md,
  },
  cardBody: {
    marginTop: spacing.sm,
  },
  button: {
    marginTop: spacing.lg,
  },
});