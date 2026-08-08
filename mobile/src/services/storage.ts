import AsyncStorage from '@react-native-async-storage/async-storage';

import { AuthSession, Locale } from '../types';

const SESSION_KEY = 'machona.session';
const LANGUAGE_KEY = 'machona.language';

export const saveSession = async (session: AuthSession) => {
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
};

export const getSession = async () => {
  const value = await AsyncStorage.getItem(SESSION_KEY);
  return value ? (JSON.parse(value) as AuthSession) : null;
};

export const clearSession = async () => {
  await AsyncStorage.removeItem(SESSION_KEY);
};

export const saveLanguage = async (language: Locale) => {
  await AsyncStorage.setItem(LANGUAGE_KEY, language);
};

export const getLanguage = async () => {
  const value = await AsyncStorage.getItem(LANGUAGE_KEY);
  return value as Locale | null;
};
