import Constants from 'expo-constants';
import { Platform } from 'react-native';

const fallbackHost = Platform.select({
  android: '10.0.2.2',
  ios: '127.0.0.1',
  default: 'localhost',
});

const extractHost = (value: string | null | undefined) =>
  value?.replace(/^[a-z]+:\/\//i, '').split(/[/:]/)[0] ?? null;

const detectedExpoHost =
  extractHost(Constants.expoConfig?.hostUri) ?? extractHost(Constants.linkingUri);

const apiHost =
  detectedExpoHost && detectedExpoHost !== 'localhost' && detectedExpoHost !== '127.0.0.1'
    ? detectedExpoHost
    : fallbackHost;

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ?? `http://${apiHost}:4000/api`;

export const WS_BASE_URL = API_BASE_URL.replace('/api', '').replace(/^http/, 'ws');

export const GOOGLE_MAPS_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? '';
