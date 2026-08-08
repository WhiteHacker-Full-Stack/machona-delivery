import AsyncStorage from '@react-native-async-storage/async-storage';

import { Locale, SellerSession } from '../types';

const SESSION_KEY = 'machona.seller.session';
const LANGUAGE_KEY = 'machona.seller.language';
const PUSH_KEY = 'machona.seller.push';

export const saveSession = async (session: SellerSession) => {
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
};

export const getSession = async () => {
  const value = await AsyncStorage.getItem(SESSION_KEY);
  return value ? (JSON.parse(value) as SellerSession) : null;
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

export const savePushPreference = async (enabled: boolean) => {
  await AsyncStorage.setItem(PUSH_KEY, enabled ? '1' : '0');
};

export const getPushPreference = async () => {
  const value = await AsyncStorage.getItem(PUSH_KEY);
  return value === '1';
};
