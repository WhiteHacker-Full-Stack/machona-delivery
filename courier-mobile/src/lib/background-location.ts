import { Platform } from 'react-native';

import { API_BASE_URL } from '../constants/config';
import { getLanguage, getSession } from '../services/storage';
import { Locale, MapPoint } from '../types';

const BACKGROUND_LOCATION_TASK = 'machona.courier.background-location';
const MOVING_INTERVAL_MS = 5_000;
const IDLE_INTERVAL_MS = 30_000;
const MOVING_SPEED_THRESHOLD = 1;

let lastSentAt = 0;
let lastPoint: MapPoint | null = null;
let taskSetupPromise: Promise<void> | null = null;

const getTaskStrings = (locale: Locale) => {
  if (locale === 'ru') {
    return {
      title: 'Machona Courier отслеживает локацию',
      body: 'Пока вы online, местоположение отправляется в фоне.',
    };
  }

  if (locale === 'en') {
    return {
      title: 'Machona Courier is tracking your location',
      body: 'Your location keeps syncing in the background while you are online.',
    };
  }

  return {
    title: 'Machona Courier joylashuvni kuzatmoqda',
    body: 'Siz online bo‘lganingizda joylashuv fonda yuboriladi.',
  };
};

const sendBackgroundLocation = async (latitude: number, longitude: number) => {
  const [session, locale] = await Promise.all([getSession(), getLanguage()]);

  if (!session?.token) {
    return;
  }

  await fetch(`${API_BASE_URL}/courier/location`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.token}`,
      'X-Language': locale ?? 'uz',
    },
    body: JSON.stringify({
      latitude,
      longitude,
    }),
  }).catch(() => null);
};

const ensureTaskIsDefined = async () => {
  if (Platform.OS === 'web') {
    return;
  }

  if (!taskSetupPromise) {
    taskSetupPromise = (async () => {
      const Location = await import('expo-location');
      const TaskManager = await import('expo-task-manager');

      if (TaskManager.isTaskDefined(BACKGROUND_LOCATION_TASK)) {
        return;
      }

      TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
        if (error) {
          return;
        }

        const locations = (data as { locations?: Array<{ coords: { latitude: number; longitude: number; speed?: number | null } }> } | undefined)?.locations;
        const current = locations?.[locations.length - 1];

        if (!current) {
          return;
        }

        const point = {
          latitude: current.coords.latitude,
          longitude: current.coords.longitude,
        };
        const speed = current.coords.speed ?? 0;
        const moving =
          speed > MOVING_SPEED_THRESHOLD ||
          (lastPoint !== null &&
            Math.abs(lastPoint.latitude - point.latitude) + Math.abs(lastPoint.longitude - point.longitude) >
              0.00008);
        const now = Date.now();
        const minInterval = moving ? MOVING_INTERVAL_MS : IDLE_INTERVAL_MS;

        if (now - lastSentAt < minInterval) {
          lastPoint = point;
          return;
        }

        lastSentAt = now;
        lastPoint = point;
        await sendBackgroundLocation(point.latitude, point.longitude);
      });
    })();
  }

  await taskSetupPromise;
};

export const startBackgroundLocationTracking = async (locale: Locale) => {
  if (Platform.OS === 'web') {
    return false;
  }

  await ensureTaskIsDefined();

  const Location = await import('expo-location');
  const alreadyStarted = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  if (alreadyStarted) {
    return true;
  }

  const permission = await Location.getBackgroundPermissionsAsync();
  let status = permission.status;

  if (status !== 'granted') {
    const requested = await Location.requestBackgroundPermissionsAsync();
    status = requested.status;
  }

  if (status !== 'granted') {
    return false;
  }

  const strings = getTaskStrings(locale);

  await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
    accuracy: Location.Accuracy.Balanced,
    timeInterval: MOVING_INTERVAL_MS,
    distanceInterval: 10,
    activityType: Location.ActivityType.AutomotiveNavigation,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: strings.title,
      notificationBody: strings.body,
      notificationColor: '#DC2626',
    },
  });

  return true;
};

export const stopBackgroundLocationTracking = async () => {
  if (Platform.OS === 'web') {
    return;
  }

  const Location = await import('expo-location');
  const alreadyStarted = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  if (!alreadyStarted) {
    return;
  }

  await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
};
