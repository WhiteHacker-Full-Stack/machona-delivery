import { useEffect, useMemo, useState } from 'react';
import {
  Image,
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
import { SellerOrderDetails } from '../types';

type Props = {
  loading: boolean;
  onAccept: () => void;
  onReject: () => void;
  order: SellerOrderDetails;
};

const formatPrice = (value: number) =>
  new Intl.NumberFormat('uz-UZ').format(value).replaceAll(',', ' ') + " so'm";

export const IncomingOrderOverlay = ({ loading, onAccept, onReject, order }: Props) => {
  const { t } = useTranslation();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const secondsRemaining = useMemo(() => {
    if (!order.live.responseDeadlineAt) {
      return 0;
    }

    return Math.max(
      0,
      Math.floor((new Date(order.live.responseDeadlineAt).getTime() - now) / 1000),
    );
  }, [now, order.live.responseDeadlineAt]);

  const mapRegion = useMemo(() => {
    const latitude =
      ((order.shop.latitude ?? 0) + (order.deliveryAddress.latitude ?? order.shop.latitude)) / 2;
    const longitude =
      ((order.shop.longitude ?? 0) + (order.deliveryAddress.longitude ?? order.shop.longitude)) / 2;

    return {
      latitude,
      longitude,
      latitudeDelta: 0.08,
      longitudeDelta: 0.08,
    };
  }, [
    order.deliveryAddress.latitude,
    order.deliveryAddress.longitude,
    order.shop.latitude,
    order.shop.longitude,
  ]);

  return (
    <SafeAreaView style={styles.overlay}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.heroCard}>
          <Text style={styles.kicker}>{t('orders.newOrder')}</Text>
          <Text style={styles.title}>{t('orders.fullscreenTitle')}</Text>
          <Text style={styles.timer}>
            {t('orders.responseTimer', {
              seconds: secondsRemaining,
            })}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{order.customer.name}</Text>
          <Text style={styles.meta}>{order.customer.phone}</Text>
          <Text style={styles.total}>{formatPrice(order.totalPrice)}</Text>
          <Text style={styles.meta}>
            {t('orders.deliveryFee')}: {formatPrice(order.deliveryPrice)}
          </Text>
          {order.distanceMeters !== null ? (
            <Text style={styles.meta}>
              {t('orders.distance')}: {(order.distanceMeters / 1000).toFixed(2)} km
            </Text>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('orders.orderItems')}</Text>
          {order.items.map((item) => (
            <View key={item.id} style={styles.row}>
              <View style={styles.rowMeta}>
                <Image source={{ uri: item.product.imageUrl }} style={styles.image} />
                <View style={styles.rowText}>
                  <Text style={styles.itemName}>{item.product.name}</Text>
                  <Text style={styles.meta}>
                    {item.quantity} x {formatPrice(item.price)}
                  </Text>
                </View>
              </View>
              <Text style={styles.itemPrice}>{formatPrice(item.quantity * item.price)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('orders.customerAddress')}</Text>
          <Text style={styles.meta}>
            {order.deliveryAddress.label ?? t('orders.addressUnknown')}
          </Text>
          <Text style={styles.addressText}>{order.deliveryAddress.addressText}</Text>
          {order.deliveryAddress.latitude !== null && order.deliveryAddress.longitude !== null ? (
            <MapView style={styles.map} initialRegion={mapRegion} scrollEnabled={false}>
              <Marker
                coordinate={{
                  latitude: order.shop.latitude,
                  longitude: order.shop.longitude,
                }}
                pinColor={palette.primary}
                title={order.shop.name}
              />
              <Marker
                coordinate={{
                  latitude: order.deliveryAddress.latitude!,
                  longitude: order.deliveryAddress.longitude!,
                }}
                pinColor={palette.danger}
                title={order.customer.name}
              />
              <Polyline
                coordinates={[
                  {
                    latitude: order.shop.latitude,
                    longitude: order.shop.longitude,
                  },
                  {
                    latitude: order.deliveryAddress.latitude!,
                    longitude: order.deliveryAddress.longitude!,
                  },
                ]}
                strokeColor={palette.primary}
                strokeWidth={4}
              />
            </MapView>
          ) : null}
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={onAccept}
            disabled={loading}
            style={[styles.actionButton, styles.acceptButton, loading ? styles.disabled : null]}
          >
            <Text style={styles.acceptText}>{t('orders.accept')}</Text>
          </Pressable>
          <Pressable
            onPress={onReject}
            disabled={loading}
            style={[styles.actionButton, styles.rejectButton, loading ? styles.disabled : null]}
          >
            <Text style={styles.rejectText}>{t('orders.reject')}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(5, 46, 22, 0.92)',
    zIndex: 40,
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
    color: palette.danger,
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
    color: palette.primaryDark,
    fontSize: 28,
    fontWeight: '900',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    alignItems: 'center',
  },
  rowMeta: {
    flexDirection: 'row',
    gap: spacing.md,
    flex: 1,
    alignItems: 'center',
  },
  rowText: {
    flex: 1,
    gap: 4,
  },
  image: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceMuted,
  },
  itemName: {
    color: palette.text,
    fontSize: 16,
    fontWeight: '700',
  },
  itemPrice: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '800',
  },
  addressText: {
    color: palette.text,
    fontSize: 15,
    lineHeight: 22,
  },
  map: {
    height: 220,
    borderRadius: radius.xl,
  },
  actions: {
    gap: spacing.md,
  },
  actionButton: {
    minHeight: 64,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptButton: {
    backgroundColor: palette.primary,
  },
  rejectButton: {
    backgroundColor: '#FEE2E2',
  },
  acceptText: {
    color: palette.surface,
    fontSize: 22,
    fontWeight: '900',
  },
  rejectText: {
    color: palette.danger,
    fontSize: 22,
    fontWeight: '900',
  },
  disabled: {
    opacity: 0.7,
  },
});
