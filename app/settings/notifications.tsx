import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Screen from '../../components/ui/Screen';
import AppHeader from '../../components/ui/AppHeader';
import Toggle from '../../components/ui/Toggle';
import { PREF_KEYS, getPrefs, setPrefs } from '../../lib/prefs';
import { colors, radius, spacing } from '../../constants/theme';

const DEFAULTS = {
  taskReminders: true,
  eventReminders: true,
  dailyDigest: false,
  sound: true,
};

export default function NotificationSettings() {
  const [prefs, setLocal] = useState(DEFAULTS);

  useEffect(() => {
    let active = true;
    getPrefs(PREF_KEYS.notifications).then((stored) => {
      if (!active) return;
      setLocal({ ...DEFAULTS, ...stored });
    });
    return () => {
      active = false;
    };
  }, []);

  const update = (key, value) => {
    const next = { ...prefs, [key]: value };
    setLocal(next);
    setPrefs(PREF_KEYS.notifications, next);
  };

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <AppHeader title="Notifications" subtitle="Stored on this device." />

        <View style={styles.group}>
          <Toggle
            label="Task reminders"
            description="Alert me when a task is due."
            value={prefs.taskReminders}
            onValueChange={(value) => update('taskReminders', value)}
          />
          <Toggle
            label="Event reminders"
            description="Alert me before an event starts."
            value={prefs.eventReminders}
            onValueChange={(value) => update('eventReminders', value)}
          />
          <Toggle
            label="Daily digest"
            description="A morning summary of the day ahead."
            value={prefs.dailyDigest}
            onValueChange={(value) => update('dailyDigest', value)}
          />
          <Toggle
            label="Sound"
            description="Play a sound with reminders."
            value={prefs.sound}
            onValueChange={(value) => update('sound', value)}
            last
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
  group: {
    marginTop: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    overflow: 'hidden',
  },
});