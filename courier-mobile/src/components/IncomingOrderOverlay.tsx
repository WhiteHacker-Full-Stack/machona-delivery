import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MapView, { Marker, Polyline } from './AdaptiveMap';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { palette, radius, spacing } from '../constants/theme';
import { CourierOffer } from '../types';

type Props = {
  loading: boolean;
  offer: CourierOffer;
  onAccept: () => void;
  onSkip: () => void;
  onTimeout: () => void;
};

const formatPrice = (value: number) =>
  new Intl.NumberFormat('uz-UZ').format(value).replaceAll(',', ' ') + " so'm";

export const IncomingOrderOverlay = ({
  loading,
  offer,
  onAccept,
  onSkip,
  onTimeout,
}: Props) => {
  const { t } = useTranslation();
  const [now, setNow] = useState(Date.now());
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const secondsRemaining = useMemo(
    () =>
      Math.max(0, Math.floor((new Date(offer.responseDeadlineAt).getTime() - now) / 1000)),
    [now, offer.responseDeadlineAt],
  );

  useEffect(() => {
    setTimedOut(false);
  }, [offer.id]);

  useEffect(() => {
    if (secondsRemaining === 0) {
      if (timedOut) {
        return;
      }

      setTimedOut(true);
      onTimeout();
    }
  }, [onTimeout, secondsRemaining, timedOut]);

  const mapRegion = useMemo(() => {
    const latitude =
      (offer.shop.latitude + (offer.deliveryAddress.latitude ?? offer.shop.latitude)) / 2;
    const longitude =
      (offer.shop.longitude + (offer.deliveryAddress.longitude ?? offer.shop.longitude)) / 2;

    return {
      latitude,
      longitude,
      latitudeDelta: 0.09,
      longitudeDelta: 0.09,
    };
  }, [offer.deliveryAddress.latitude, offer.deliveryAddress.longitude, offer.shop.latitude, offer.shop.longitude]);

  return (
    <SafeAreaView style={styles.overlay}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.heroCard}>
          <Text style={styles.kicker}>{t('orders.newOrder')}</Text>
          <Text style={styles.title}>{t('orders.offerTitle')}</Text>
          <Text style={styles.timer}>{t('orders.responseTimer', { seconds: secondsRemaining })}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{offer.shop.name}</Text>
          <Text style={styles.meta}>{offer.shop.addressText}</Text>
          <Text style={styles.meta}>
            {t('orders.customerAddress')}: {offer.deliveryAddress.addressText}
          </Text>
          <Text style={styles.meta}>
            {t('orders.courierToShop')}: {offer.distances.courierToShopMeters !== null
              ? `${(offer.distances.courierToShopMeters / 1000).toFixed(2)} km`
              : '—'}
          </Text>
          <Text style={styles.meta}>
            {t('orders.shopToClient')}: {offer.distances.shopToClientMeters !== null
              ? `${(offer.distances.shopToClientMeters / 1000).toFixed(2)} km`
              : '—'}
          </Text>
          <Text style={styles.total}>
            {t('orders.deliveryFee')}: {formatPrice(offer.payout.deliveryPrice)}
          </Text>
          <Text style={styles.share}>
            {t('orders.courierShare')}: {formatPrice(offer.payout.courierShare)}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('orders.routePreview')}</Text>
          <MapView style={styles.map} initialRegion={mapRegion} scrollEnabled={false}>
            <Marker
              coordinate={{
                latitude: offer.shop.latitude,
                longitude: offer.shop.longitude,
              }}
              pinColor={palette.primary}
              title={offer.shop.name}
            />
            {offer.deliveryAddress.latitude !== null && offer.deliveryAddress.longitude !== null ? (
              <>
                <Marker
                  coordinate={{
                    latitude: offer.deliveryAddress.latitude,
                    longitude: offer.deliveryAddress.longitude,
                  }}
                  pinColor={palette.success}
                  title={offer.customer.name}
                />
                <Polyline
                  coordinates={[
                    {
                      latitude: offer.shop.latitude,
                      longitude: offer.shop.longitude,
                    },
                    {
                      latitude: offer.deliveryAddress.latitude,
                      longitude: offer.deliveryAddress.longitude,
                    },
                  ]}
                  strokeColor={palette.primary}
                  strokeWidth={4}
                />
              </>
            ) : null}
          </MapView>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('orders.orderItems')}</Text>
          {offer.items.map((item) => (
            <View key={item.id} style={styles.itemRow}>
              <Text style={styles.itemName}>{item.product.name} × {item.quantity}</Text>
              <Text style={styles.itemPrice}>{formatPrice(item.price * item.quantity)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={onAccept}
            disabled={loading}
            style={[styles.acceptButton, loading ? styles.disabled : null]}
          >
            <Text style={styles.acceptText}>{t('orders.accept')}</Text>
          </Pressable>
          <Pressable
            onPress={onSkip}
            disabled={loading}
            style={[styles.skipButton, loading ? styles.disabled : null]}
          >
            <Text style={styles.skipText}>{t('orders.skip')}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(63, 18, 18, 0.94)',
    zIndex: 50,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  heroCard: {
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    gap: spacing.sm,
  },
  kicker: {
    color: palette.primary,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1,
  },
  title: {
    color: palette.text,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '900',
  },
  timer: {
    color: palette.primary,
    fontSize: 18,
    fontWeight: '800',
  },
  card: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    gap: spacing.sm,
  },
  sectionTitle: {
    color: palette.text,
    fontSize: 20,
    fontWeight: '800',
  },
  meta: {
    color: palette.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  total: {
    color: palette.text,
    fontSize: 20,
    fontWeight: '900',
  },
  share: {
    color: palette.success,
    fontSize: 18,
    fontWeight: '900',
  },
  map: {
    height: 220,
    borderRadius: radius.lg,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  itemName: {
    color: palette.text,
    fontSize: 15,
    flex: 1,
  },
  itemPrice: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  actions: {
    gap: spacing.md,
  },
  acceptButton: {
    minHeight: 62,
    borderRadius: radius.pill,
    backgroundColor: palette.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptText: {
    color: palette.surface,
    fontSize: 18,
    fontWeight: '900',
  },
  skipButton: {
    minHeight: 52,
    borderRadius: radius.pill,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: {
    color: '#374151',
    fontSize: 15,
    fontWeight: '800',
  },
  disabled: {
    opacity: 0.6,
  },
});
