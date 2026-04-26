import AsyncStorage from '@react-native-async-storage/async-storage';

const SESSION_KEY = 'zerobite.session';

export async function saveSession(value: string) {
  await AsyncStorage.setItem(SESSION_KEY, value);
}

export async function loadSession() {
  return AsyncStorage.getItem(SESSION_KEY);
}

export async function clearSession() {
  await AsyncStorage.removeItem(SESSION_KEY);
}
