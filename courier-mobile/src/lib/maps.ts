import { Alert, Linking } from 'react-native';

import { GOOGLE_MAPS_API_KEY } from '../constants/config';
import { MapPoint } from '../types';

type RouteSnapshot = {
  distanceMeters: number | null;
  durationMinutes: number | null;
  points: MapPoint[];
  usedFallback: boolean;
};

const decodePolyline = (encoded: string): MapPoint[] => {
  const points: MapPoint[] = [];
  let index = 0;
  let latitude = 0;
  let longitude = 0;

  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte = 0;

    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    latitude += result & 1 ? ~(result >> 1) : result >> 1;

    result = 0;
    shift = 0;

    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    longitude += result & 1 ? ~(result >> 1) : result >> 1;

    points.push({
      latitude: latitude / 1e5,
      longitude: longitude / 1e5,
    });
  }

  return points;
};

const interpolateRoute = (origin: MapPoint, destination: MapPoint): MapPoint[] =>
  Array.from({ length: 5 }, (_, index) => {
    const ratio = index / 4;
    return {
      latitude: origin.latitude + (destination.latitude - origin.latitude) * ratio,
      longitude: origin.longitude + (destination.longitude - origin.longitude) * ratio,
    };
  });

const calculateDistanceMeters = (origin: MapPoint, destination: MapPoint) => {
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const earthRadius = 6_371_000;
  const deltaLatitude = toRadians(destination.latitude - origin.latitude);
  const deltaLongitude = toRadians(destination.longitude - origin.longitude);
  const latitudeA = toRadians(origin.latitude);
  const latitudeB = toRadians(destination.latitude);
  const arc =
    Math.sin(deltaLatitude / 2) ** 2 +
    Math.cos(latitudeA) * Math.cos(latitudeB) * Math.sin(deltaLongitude / 2) ** 2;

  return Math.round(earthRadius * 2 * Math.atan2(Math.sqrt(arc), Math.sqrt(1 - arc)));
};

export const getRouteSnapshot = async (
  origin: MapPoint,
  destination: MapPoint,
): Promise<RouteSnapshot> => {
  if (!GOOGLE_MAPS_API_KEY) {
    const distanceMeters = calculateDistanceMeters(origin, destination);

    return {
      distanceMeters,
      durationMinutes: Math.max(1, Math.round(distanceMeters / 700)),
      points: interpolateRoute(origin, destination),
      usedFallback: true,
    };
  }

  try {
    const url =
      'https://maps.googleapis.com/maps/api/directions/json?' +
      `origin=${origin.latitude},${origin.longitude}&destination=${destination.latitude},${destination.longitude}` +
      `&mode=driving&key=${GOOGLE_MAPS_API_KEY}`;
    const response = await fetch(url);
    const payload = (await response.json()) as {
      routes?: Array<{
        overview_polyline?: { points?: string };
        legs?: Array<{
          distance?: { value?: number };
          duration?: { value?: number };
        }>;
      }>;
    };
    const route = payload.routes?.[0];
    const leg = route?.legs?.[0];
    const encoded = route?.overview_polyline?.points;

    if (!encoded) {
      throw new Error('Directions unavailable');
    }

    return {
      distanceMeters: leg?.distance?.value ?? null,
      durationMinutes:
        typeof leg?.duration?.value === 'number' ? Math.max(1, Math.round(leg.duration.value / 60)) : null,
      points: decodePolyline(encoded),
      usedFallback: false,
    };
  } catch {
    const distanceMeters = calculateDistanceMeters(origin, destination);

    return {
      distanceMeters,
      durationMinutes: Math.max(1, Math.round(distanceMeters / 700)),
      points: interpolateRoute(origin, destination),
      usedFallback: true,
    };
  }
};

export const promptExternalNavigation = async (
  destination: MapPoint,
  title: string,
) => {
  const googleAppUrl = `comgooglemaps://?daddr=${destination.latitude},${destination.longitude}&directionsmode=driving`;
  const googleWebUrl = `https://www.google.com/maps/dir/?api=1&destination=${destination.latitude},${destination.longitude}&travelmode=driving`;
  const yandexUrl = `yandexnavi://build_route_on_map?lat_to=${destination.latitude}&lon_to=${destination.longitude}`;

  const [hasGoogleApp, hasYandex] = await Promise.all([
    Linking.canOpenURL(googleAppUrl),
    Linking.canOpenURL(yandexUrl),
  ]);

  const openGoogle = () => void Linking.openURL(hasGoogleApp ? googleAppUrl : googleWebUrl);
  const openYandex = () => void Linking.openURL(yandexUrl);

  const buttons = [];

  if (hasGoogleApp) {
    buttons.push({
      text: 'Google Maps',
      onPress: openGoogle,
    });
  }

  if (hasYandex) {
    buttons.push({
      text: 'Yandex Navigator',
      onPress: openYandex,
    });
  }

  buttons.push({
    text: hasGoogleApp ? 'Brauzerda ochish' : 'Google Maps',
    onPress: openGoogle,
  });
  buttons.push({
    text: 'Bekor qilish',
    style: 'cancel' as const,
  });

  Alert.alert(title, '', buttons);
};
