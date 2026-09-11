import AsyncStorage from '@react-native-async-storage/async-storage';

export const PREF_KEYS = {
  notifications: 'kaya.notifications',
  voice: 'kaya.voice',
};

export async function getPrefs(key) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export async function setPrefs(key, value) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export async function clearPrefs(keys) {
  try {
    await AsyncStorage.multiRemove(keys);
    return true;
  } catch {
    return false;
  }
}