import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Button from '../../components/ui/Button';
import { PREF_KEYS, clearPrefs } from '../../lib/prefs';
import { colors, spacing } from '../../constants/theme';

export default function PrivacySettings() {
  const onClear = async () => {
    await clearPrefs([PREF_KEYS.notifications, PREF_KEYS.voice]);
    Alert.alert('Cleared', 'Local preferences were removed from this device.');
  };

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text variant="title" style={styles.title}>
          Privacy
        </Text>

        <View style={styles.section}>
          <Text variant="label">Your data</Text>
          <Text variant="body" color={colors.textMuted} style={styles.body}>
            Tasks, events, reminders, lists and notes are stored in your own KAYA account and
            are readable only by you. Row level security enforces this at the database.
          </Text>
        </View>

        <View style={styles.section}>
          <Text variant="label">Voice recordings</Text>
          <Text variant="body" color={colors.textMuted} style={styles.body}>
            Transcripts are saved to your account. Raw audio is not uploaded.
          </Text>
        </View>

        <View style={styles.section}>
          <Text variant="label">On this device</Text>
          <Text variant="body" color={colors.textMuted} style={styles.body}>
            Notification and voice preferences are stored locally and are cleared when you
            sign out of the device.
          </Text>
          <Button
            label="Clear local preferences"
            variant="secondary"
            onPress={onClear}
            style={styles.button}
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
  section: {
    marginTop: spacing.xl,
  },
  body: {
    marginTop: spacing.sm,
  },
  button: {
    marginTop: spacing.md,
  },
});