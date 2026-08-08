import { Platform } from 'react-native';

type PermissionResponse = {
  status: string;
};

type PositionResponse = {
  coords: {
    latitude: number;
    longitude: number;
  };
};

export type LocationSubscription = {
  remove: () => void;
};

const loadExpoLocation = async () => import('expo-location');

export const requestForegroundPermissionsAsync = async (): Promise<PermissionResponse> => {
  if (Platform.OS === 'web') {
    return {
      status: typeof navigator !== 'undefined' && 'geolocation' in navigator ? 'granted' : 'denied',
    };
  }

  const Location = await loadExpoLocation();
  return Location.requestForegroundPermissionsAsync();
};

export const getCurrentPositionAsync = async (): Promise<PositionResponse> => {
  if (Platform.OS === 'web') {
    return new Promise((resolve, reject) => {
      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        reject(new Error('Geolocation is not available'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            coords: {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            },
          });
        },
        reject,
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 5000,
        },
      );
    });
  }

  const Location = await loadExpoLocation();
  return Location.getCurrentPositionAsync({});
};

export const watchPositionAsync = async (
  callback: (position: PositionResponse) => void,
): Promise<LocationSubscription> => {
  if (Platform.OS === 'web') {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      throw new Error('Geolocation is not available');
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        callback({
          coords: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          },
        });
      },
      () => {
        return;
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 5000,
      },
    );

    return {
      remove: () => navigator.geolocation.clearWatch(watchId),
    };
  }

  const Location = await loadExpoLocation();
  const subscription = await Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.Balanced,
      timeInterval: 5000,
      distanceInterval: 15,
      mayShowUserSettingsDialog: true,
    },
    (position) => {
      callback({
        coords: {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        },
      });
    },
  );

  return {
    remove: () => subscription.remove(),
  };
};
