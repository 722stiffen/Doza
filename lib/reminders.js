import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';

export const GEOFENCE_TASK = 'DOZA_GEOFENCE';
const REGION_KEY = 'doza.geofences';

/**
 * Smart reminder #1 — relative.
 * "tomorrow", "in 2 hours" are resolved to an absolute date by the AI prompt
 * (see supabase/functions/parse-voice/index.ts), so this just rehydrates it.
 */
export function resolveRelativeReminder(date, time) {
  if (!date) return null;
  const iso = `${date}T${time ?? '09:00'}:00`;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Smart reminder #2 — location based, backed by expo-location geofencing.
 */
if (!TaskManager.isTaskDefined(GEOFENCE_TASK)) {
  TaskManager.defineTask(GEOFENCE_TASK, async ({ data, error }) => {
    if (error) return;
    const { eventType, region } = data ?? {};
    if (eventType !== Location.GeofencingEventType.Enter) return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Doza',
        body: region?.identifier ? `You are near: ${region.identifier}` : 'You arrived at a saved place.',
        data: { geofence: region?.identifier ?? null },
      },
      trigger: null,
    });
  });
}

export async function ensureLocationPermissions() {
  const foreground = await Location.requestForegroundPermissionsAsync();
  if (foreground.status !== 'granted') return false;

  const background = await Location.requestBackgroundPermissionsAsync();
  return background.status === 'granted';
}

async function readRegions() {
  try {
    const raw = await AsyncStorage.getItem(REGION_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function writeRegions(regions) {
  await AsyncStorage.setItem(REGION_KEY, JSON.stringify(regions));
}

export async function addGeofence({ identifier, latitude, longitude, radius = 200 }) {
  const regions = await readRegions();
  const next = [
    ...regions.filter((region) => region.identifier !== identifier),
    { identifier, latitude, longitude, radius, notifyOnEnter: true, notifyOnExit: false },
  ];
  await writeRegions(next);
  await Location.startGeofencingAsync(GEOFENCE_TASK, next);
  return next;
}

export async function removeGeofence(identifier) {
  const regions = await readRegions();
  const next = regions.filter((region) => region.identifier !== identifier);
  await writeRegions(next);

  if (next.length) {
    await Location.startGeofencingAsync(GEOFENCE_TASK, next);
  } else {
    await Location.stopGeofencingAsync(GEOFENCE_TASK);
  }

  return next;
}

/**
 * Smart reminder #3 — event based.
 * Fired the night before by a Supabase pg_cron job that calls the
 * `send-reminders` Edge Function. See supabase/schema.sql for the schedule.
 */
export const EVENT_REMINDER_LEAD_HOURS = 12;