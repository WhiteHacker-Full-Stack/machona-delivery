import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MapView, { Marker, Polyline } from '../components/AdaptiveMap';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { PrimaryButton } from '../components/PrimaryButton';
import { palette, radius, spacing } from '../constants/theme';
import { useCourierApp } from '../context/AppContext';
import { getRouteSnapshot, promptExternalNavigation } from '../lib/maps';
import { MapPoint, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Map'>;

type RoutePreview = Awaited<ReturnType<typeof getRouteSnapshot>> | null;

const formatDistance = (distanceMeters: number | null) => {
  if (distanceMeters === null) {
    return '—';
  }

  return distanceMeters >= 1000
    ? `${(distanceMeters / 1000).toFixed(2)} km`
    : `${distanceMeters} m`;
};

export const MapScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const {
    session,
    locale,
    mapSnapshot,
    mapLoading,
    locationTrail,
    backgroundTrackingEnabled,
    refreshMap,
    activeOrder,
  } = useCourierApp();
  const [routePreview, setRoutePreview] = useState<RoutePreview>(null);

  const courierPoint = mapSnapshot?.location
    ? {
        latitude: mapSnapshot.location.latitude,
        longitude: mapSnapshot.location.longitude,
      }
    : session?.location
      ? {
          latitude: session.location.latitude,
          longitude: session.location.longitude,
        }
      : null;
  const activeRoute = mapSnapshot?.activeRoute ?? null;
  const activeDestination = activeRoute?.destination ?? null;
  const hasDestination =
    activeDestination?.latitude !== null && activeDestination?.longitude !== null;
  const destinationPoint: MapPoint | null =
    hasDestination && activeDestination
      ? {
          latitude: activeDestination.latitude as number,
          longitude: activeDestination.longitude as number,
        }
      : null;
  const trailPoints = activeRoute?.trail.length ? activeRoute.trail : locationTrail;

  useEffect(() => {
    void refreshMap();

    const interval = setInterval(() => {
      void refreshMap();
    }, 15_000);

    return () => clearInterval(interval);
  }, [locale, session?.courier.id, session?.courier.isOnline]);

  useEffect(() => {
    let cancelled = false;

    const loadRoute = async () => {
      if (!courierPoint || !destinationPoint) {
        setRoutePreview(null);
        return;
      }

      const nextRoute = await getRouteSnapshot(courierPoint, destinationPoint);
      if (!cancelled) {
        setRoutePreview(nextRoute);
      }
    };

    void loadRoute();

    return () => {
      cancelled = true;
    };
  }, [courierPoint, destinationPoint]);

  const mapRegion = useMemo(() => {
    const points: MapPoint[] = [];

    if (courierPoint) {
      points.push(courierPoint);
    }

    if (destinationPoint) {
      points.push(destinationPoint);
    }

    points.push(...mapSnapshot?.nearbyShops.map((shop) => ({
      latitude: shop.latitude,
      longitude: shop.longitude,
    })) ?? []);

    if (!points.length) {
      return {
        latitude: 41.3111,
        longitude: 69.2797,
        latitudeDelta: 0.18,
        longitudeDelta: 0.18,
      };
    }

    const latitudes = points.map((point) => point.latitude);
    const longitudes = points.map((point) => point.longitude);
    const minLatitude = Math.min(...latitudes);
    const maxLatitude = Math.max(...latitudes);
    const minLongitude = Math.min(...longitudes);
    const maxLongitude = Math.max(...longitudes);

    return {
      latitude: (minLatitude + maxLatitude) / 2,
      longitude: (minLongitude + maxLongitude) / 2,
      latitudeDelta: Math.max(0.04, (maxLatitude - minLatitude) * 1.8 + 0.02),
      longitudeDelta: Math.max(0.04, (maxLongitude - minLongitude) * 1.8 + 0.02),
    };
  }, [courierPoint, destinationPoint, mapSnapshot?.nearbyShops]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topRow}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backPill}>
            <Text style={styles.backText}>{t('common.back')}</Text>
          </Pressable>
          <PrimaryButton label={t('map.refresh')} onPress={() => void refreshMap()} variant="ghost" />
        </View>

        <View style={styles.header}>
          <Text style={styles.title}>{t('map.title')}</Text>
          <Text style={styles.subtitle}>
            {session?.courier.isOnline ? t('map.onlineSubtitle') : t('map.offlineSubtitle')}
          </Text>
        </View>

        {session?.courier.isOnline ? (
          <View style={[styles.banner, backgroundTrackingEnabled ? styles.bannerActive : styles.bannerIdle]}>
            <Text style={styles.bannerTitle}>{t('map.backgroundTitle')}</Text>
            <Text style={styles.bannerText}>
              {backgroundTrackingEnabled ? t('map.backgroundActive') : t('map.backgroundWaiting')}
            </Text>
          </View>
        ) : null}

        <View style={styles.mapShell}>
          <MapView style={styles.map} region={mapRegion}>
            {mapSnapshot?.nearbyShops.map((shop) => (
              <Marker
                key={shop.id}
                coordinate={{
                  latitude: shop.latitude,
                  longitude: shop.longitude,
                }}
                pinColor={palette.success}
                title={shop.name}
                description={shop.addressText}
              />
            ))}

            {courierPoint ? (
              <Marker coordinate={courierPoint} pinColor={palette.primary} title={t('map.courierMarker')} />
            ) : null}

            {activeRoute ? (
              <Marker
                coordinate={{
                  latitude: activeRoute.shop.latitude,
                  longitude: activeRoute.shop.longitude,
                }}
                pinColor={palette.success}
                title={activeRoute.shop.name}
                description={activeRoute.shop.addressText}
              />
            ) : null}

            {activeRoute && destinationPoint ? (
              <Marker
                coordinate={destinationPoint}
                pinColor={activeRoute.destinationType === 'customer' ? '#2563EB' : palette.success}
                title={activeRoute.destination.name}
                description={activeRoute.destination.addressText}
              />
            ) : null}

            {trailPoints.length > 1 ? (
              <Polyline coordinates={trailPoints} strokeColor={palette.accent} strokeWidth={4} />
            ) : null}

            {routePreview?.points.length ? (
              <Polyline
                coordinates={routePreview.points}
                strokeColor="#2563EB"
                strokeWidth={5}
                lineDashPattern={routePreview.usedFallback ? [8, 10] : undefined}
              />
            ) : null}
          </MapView>

          {mapLoading ? (
            <View style={styles.mapLoader}>
              <ActivityIndicator size="large" color={palette.primary} />
            </View>
          ) : null}
        </View>

        {activeRoute ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t('map.activeRoute')}</Text>
            <Text style={styles.routeTitle}>{activeRoute.destination.name}</Text>
            <Text style={styles.meta}>{t(`orders.stage.${activeRoute.stage}`)}</Text>
            <Text style={styles.meta}>{activeRoute.destination.addressText}</Text>
            <View style={styles.statRow}>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>
                  {formatDistance(routePreview?.distanceMeters ?? activeRoute.distanceMeters)}
                </Text>
                <Text style={styles.statLabel}>{t('map.distance')}</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>
                  {routePreview?.durationMinutes ?? activeRoute.estimatedArrivalMinutes ?? '—'}
                </Text>
                <Text style={styles.statLabel}>{t('map.eta')}</Text>
              </View>
            </View>
            {routePreview ? (
              <Text style={styles.meta}>
                {routePreview.usedFallback ? t('map.routeFallback') : t('map.routeGoogle')}
              </Text>
            ) : null}
            <View style={styles.actionRow}>
              <PrimaryButton
                label={t('map.openNavigation')}
                onPress={() =>
                  destinationPoint
                    ? void promptExternalNavigation(destinationPoint, t('map.navigationChoice'))
                    : undefined
                }
                disabled={!destinationPoint}
              />
              {activeOrder ? (
                <PrimaryButton
                  label={t('map.openOrder')}
                  onPress={() => navigation.navigate('ActiveOrder')}
                  variant="ghost"
                />
              ) : null}
            </View>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t('map.nearbyShops')}</Text>
            <Text style={styles.meta}>{t('map.nearbyHint')}</Text>
            {mapSnapshot?.nearbyShops.length ? (
              mapSnapshot.nearbyShops.slice(0, 5).map((shop) => (
                <View key={shop.id} style={styles.shopRow}>
                  <View style={styles.shopDot} />
                  <View style={styles.shopCopy}>
                    <Text style={styles.shopName}>{shop.name}</Text>
                    <Text style={styles.shopMeta}>
                      {shop.categoryName} · {formatDistance(shop.distanceMeters)}
                    </Text>
                  </View>
                </View>
              ))
            ) : (
              <Text style={styles.meta}>{t('map.noNearbyShops')}</Text>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: palette.background,
  },
  content: {
    padding: spacing.xl,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  backPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
  },
  backText: {
    color: palette.primary,
    fontWeight: '700',
  },
  header: {
    gap: 6,
  },
  title: {
    color: palette.text,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '900',
  },
  subtitle: {
    color: palette.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  banner: {
    padding: spacing.md,
    borderRadius: radius.lg,
    gap: 4,
  },
  bannerActive: {
    backgroundColor: palette.primarySoft,
    borderWidth: 1,
    borderColor: palette.border,
  },
  bannerIdle: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: palette.warning,
  },
  bannerTitle: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '800',
  },
  bannerText: {
    color: palette.text,
    fontSize: 14,
    lineHeight: 20,
  },
  mapShell: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
  },
  map: {
    height: 420,
  },
  mapLoader: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
  },
  card: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    gap: spacing.md,
  },
  sectionTitle: {
    color: palette.text,
    fontSize: 22,
    fontWeight: '800',
  },
  routeTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '800',
  },
  meta: {
    color: palette.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  statRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  statCard: {
    flex: 1,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceMuted,
    gap: 4,
  },
  statValue: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '900',
  },
  statLabel: {
    color: palette.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  actionRow: {
    gap: spacing.sm,
  },
  shopRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  shopDot: {
    width: 14,
    height: 14,
    borderRadius: 999,
    backgroundColor: palette.success,
  },
  shopCopy: {
    flex: 1,
    gap: 2,
  },
  shopName: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  shopMeta: {
    color: palette.textMuted,
    fontSize: 13,
  },
});
