import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Toggle from '../../components/ui/Toggle';
import { PREF_KEYS, getPrefs, setPrefs } from '../../lib/prefs';
import { spacing } from '../../constants/theme';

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
      <View style={styles.content}>
        <Text variant="title" style={styles.title}>
          Notifications
        </Text>
        <Text variant="caption" style={styles.sub}>
          Stored on this device.
        </Text>

        <View style={styles.list}>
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
          />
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
  sub: {
    marginTop: spacing.xs,
  },
  list: {
    marginTop: spacing.lg,
  },
});