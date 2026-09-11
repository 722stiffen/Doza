import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

// Show reminders even while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export const CHANNEL_ID = 'doza-reminders';

export async function ensureNotificationPermissions() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Reminders',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#5B6CFF',
    });
  }

  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;
  if (existing.canAskAgain === false) return false;

  const requested = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: true, allowSound: true },
  });

  return Boolean(requested.granted);
}

export async function getNotificationPermission() {
  const status = await Notifications.getPermissionsAsync();
  return Boolean(status.granted);
}

/**
 * Schedule a one-off local notification.
 * `date` may be a Date or an ISO string.
 */
export async function scheduleAt(date, { title = 'Doza', body = '', data = {} } = {}) {
  const when = date instanceof Date ? date : new Date(date ?? NaN);
  if (Number.isNaN(when.getTime())) return null;
  if (when.getTime() <= Date.now()) return null;

  return Notifications.scheduleNotificationAsync({
    content: { title, body, sound: 'default', data },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: when,
      channelId: CHANNEL_ID,
    },
  });
}

/** Convenience wrapper matching the reminder flow: Doza / <task title>. */
export function scheduleReminder(remindAt, taskTitle, data = {}) {
  return scheduleAt(remindAt, { title: 'Doza', body: taskTitle, data });
}

export function scheduleNow({ title = 'Doza', body = '', data = {} } = {}) {
  return Notifications.scheduleNotificationAsync({
    content: { title, body, sound: 'default', data },
    trigger: null,
  });
}

export async function cancelScheduled(identifier) {
  if (!identifier) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(identifier);
  } catch {
    // Already gone.
  }
}

export async function cancelAllScheduled() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

export const notificationListeners = {
  onReceived: (handler) => Notifications.addNotificationReceivedListener(handler),
  onResponse: (handler) => Notifications.addNotificationResponseReceivedListener(handler),
};