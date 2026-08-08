import { Platform } from 'react-native';

export type ReverseGeocodeAddress = {
  street?: string | null;
  district?: string | null;
  city?: string | null;
};

type PermissionResponse = {
  status: string;
};

type PositionResponse = {
  coords: {
    latitude: number;
    longitude: number;
  };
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

export const reverseGeocodeAsync = async (coords: {
  latitude: number;
  longitude: number;
}): Promise<ReverseGeocodeAddress[]> => {
  if (Platform.OS === 'web') {
    return [];
  }

  const Location = await loadExpoLocation();
  return Location.reverseGeocodeAsync(coords);
};

export const calculateDistanceMeters = (
  latitudeA: number,
  longitudeA: number,
  latitudeB: number,
  longitudeB: number,
) => {
  const earthRadiusMeters = 6371000;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const deltaLatitude = toRadians(latitudeB - latitudeA);
  const deltaLongitude = toRadians(longitudeB - longitudeA);

  const a =
    Math.sin(deltaLatitude / 2) * Math.sin(deltaLatitude / 2) +
    Math.cos(toRadians(latitudeA)) *
      Math.cos(toRadians(latitudeB)) *
      Math.sin(deltaLongitude / 2) *
      Math.sin(deltaLongitude / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusMeters * c);
};

export const formatReverseGeocode = (result: ReverseGeocodeAddress | null) => {
  if (!result) {
    return 'GPS';
  }

  return [result.street, result.district, result.city].filter(Boolean).join(', ');
};
