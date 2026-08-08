import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MapView, { Circle, Marker, Polyline, Region } from '../components/AdaptiveMap';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { BackButton } from '../components/BackButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { TextField } from '../components/TextField';
import { palette, radius, spacing } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { formatPrice } from '../lib/delivery';
import { notifyOrderUpdate } from '../lib/notifications';
import { useBreakpoint } from '../lib/responsive';
import { orderApi } from '../services/api';
import { RootStackParamList, OrderStatus, OrderTracking } from '../types';
import { WS_BASE_URL } from '../constants/config';

type Props = NativeStackScreenProps<RootStackParamList, 'OrderTracking'>;

const trackingStatuses: OrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'finding_courier',
  'courier_to_shop',
  'courier_to_client',
  'delivered',
];

const statusProgressMap: Record<OrderStatus, number> = {
  pending: 0.08,
  confirmed: 0.24,
  rejected: 0,
  preparing: 0.52,
  finding_courier: 0.68,
  courier_to_shop: 0.8,
  courier_to_client: 0.92,
  delivered: 1,
  cancelled: 0,
};

const getRegionFromOrder = (order: OrderTracking | null): Region => {
  if (!order) {
    return {
      latitude: 41.3111,
      longitude: 69.2797,
      latitudeDelta: 0.05,
      longitudeDelta: 0.05,
    };
  }

  const courierLatitude = order.live.courierLatitude ?? order.shop.latitude;
  const courierLongitude = order.live.courierLongitude ?? order.shop.longitude;
  const targetLatitude =
    order.status === 'courier_to_client' || order.status === 'delivered'
      ? (order.deliveryAddress.latitude ?? order.shop.latitude)
      : order.shop.latitude;
  const targetLongitude =
    order.status === 'courier_to_client' || order.status === 'delivered'
      ? (order.deliveryAddress.longitude ?? order.shop.longitude)
      : order.shop.longitude;

  return {
    latitude: (courierLatitude + targetLatitude) / 2,
    longitude: (courierLongitude + targetLongitude) / 2,
    latitudeDelta: Math.max(0.03, Math.abs(courierLatitude - targetLatitude) * 2 + 0.02),
    longitudeDelta: Math.max(0.03, Math.abs(courierLongitude - targetLongitude) * 2 + 0.02),
  };
};

const StarRating = ({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) => (
  <View style={styles.starsRow}>
    {[1, 2, 3, 4, 5].map((star) => (
      <Pressable key={star} onPress={() => onChange(star)} style={styles.starButton}>
        <Text style={[styles.star, star <= value ? styles.starActive : null]}>★</Text>
      </Pressable>
    ))}
  </View>
);

export const OrderTrackingScreen = ({ navigation, route }: Props) => {
  const { t } = useTranslation();
  const { session, locale } = useAppContext();
  const { isDesktop } = useBreakpoint();
  const [order, setOrder] = useState<OrderTracking | null>(null);
  const [loading, setLoading] = useState(true);
  const [circleRadius, setCircleRadius] = useState(250);
  const [shopRating, setShopRating] = useState(0);
  const [shopComment, setShopComment] = useState('');
  const [courierRating, setCourierRating] = useState(0);
  const [courierComment, setCourierComment] = useState('');
  const [savingRating, setSavingRating] = useState(false);
  const previousStatusRef = useRef<OrderStatus | null>(null);

  useEffect(() => {
    const loadOrder = async () => {
      if (!session) {
        return;
      }

      try {
        setLoading(true);
        const response = await orderApi.getById(route.params.orderId, locale, session.token);
        setOrder(response);
        setShopRating(response.rating?.shopRating ?? 0);
        setShopComment(response.rating?.shopComment ?? '');
        setCourierRating(response.rating?.courierRating ?? 0);
        setCourierComment(response.rating?.courierComment ?? '');
      } catch {
        Alert.alert(t('common.appName'), t('errors.ORDER_NOT_FOUND'));
      } finally {
        setLoading(false);
      }
    };

    void loadOrder();
  }, [locale, route.params.orderId, session, t]);

  useEffect(() => {
    if (!session) {
      return;
    }

    const socket = new WebSocket(`${WS_BASE_URL}/ws`);

    socket.onopen = () => {
      socket.send(
        JSON.stringify({
          type: 'subscribe',
          orderId: route.params.orderId,
        }),
      );
    };

    socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data) as {
          type?: string;
          payload?: OrderTracking;
        };

        if (message.type === 'order_update' && message.payload) {
          setOrder(message.payload);
        }
      } catch {
        // Ignore invalid realtime packets.
      }
    };

    return () => {
      socket.close();
    };
  }, [route.params.orderId, session]);

  useEffect(() => {
    if (!order) {
      return;
    }

    const previousStatus = previousStatusRef.current;
    if (previousStatus && previousStatus !== order.status) {
      if (order.status === 'rejected') {
        void notifyOrderUpdate(t('common.appName'), t('order.unavailable'));
        Alert.alert(t('common.appName'), t('order.unavailable'));
      }

      if (order.status === 'delivered') {
        void notifyOrderUpdate(t('common.appName'), t('order.delivered'));
        Alert.alert(t('common.appName'), t('order.delivered'));
      }
    }

    previousStatusRef.current = order.status;
  }, [order, t]);

  useEffect(() => {
    if (order?.status !== 'finding_courier') {
      setCircleRadius(250);
      return;
    }

    const interval = setInterval(() => {
      setCircleRadius((currentRadius) => (currentRadius >= 2200 ? 250 : currentRadius + 220));
    }, 350);

    return () => clearInterval(interval);
  }, [order?.status]);

  const progressValue = order ? statusProgressMap[order.status] : 0;
  const region = useMemo(() => getRegionFromOrder(order), [order]);

  const handleSubmitRating = async () => {
    if (!session || !order) {
      return;
    }

    try {
      setSavingRating(true);
      const response = await orderApi.submitRating(
        order.id,
        {
          shopRating: shopRating || undefined,
          shopComment: shopComment.trim() || undefined,
          courierRating: courierRating || undefined,
          courierComment: courierComment.trim() || undefined,
        },
        locale,
        session.token,
      );
      setOrder(response);
      Alert.alert(t('common.appName'), t('order.ratingSaved'));
    } catch {
      Alert.alert(t('common.appName'), t('errors.UNKNOWN_ERROR'));
    } finally {
      setSavingRating(false);
    }
  };

  const currentStatusIndex = order ? trackingStatuses.indexOf(order.status) : -1;

  if (loading || !order) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const mapBlock = (
    <View style={[styles.mapCard, isDesktop ? styles.mapCardDesktop : null]}>
      <MapView style={[styles.map, isDesktop ? styles.mapDesktop : null]} region={region}>
        {order.deliveryAddress.latitude !== null && order.deliveryAddress.longitude !== null ? (
          <Polyline
            coordinates={
              order.live.courierLatitude !== null && order.live.courierLongitude !== null
                ? [
                    {
                      latitude: order.shop.latitude,
                      longitude: order.shop.longitude,
                    },
                    {
                      latitude: order.live.courierLatitude,
                      longitude: order.live.courierLongitude,
                    },
                    {
                      latitude: order.deliveryAddress.latitude,
                      longitude: order.deliveryAddress.longitude,
                    },
                  ]
                : [
                    {
                      latitude: order.shop.latitude,
                      longitude: order.shop.longitude,
                    },
                    {
                      latitude: order.deliveryAddress.latitude,
                      longitude: order.deliveryAddress.longitude,
                    },
                  ]
            }
            strokeColor={palette.primary}
            strokeWidth={4}
          />
        ) : null}
        <Marker
          coordinate={{
            latitude: order.shop.latitude,
            longitude: order.shop.longitude,
          }}
          title={order.shop.name}
          description={t('order.shopInfo')}
          pinColor={palette.primary}
        />
        {order.deliveryAddress.latitude !== null && order.deliveryAddress.longitude !== null ? (
          <Marker
            coordinate={{
              latitude: order.deliveryAddress.latitude,
              longitude: order.deliveryAddress.longitude,
            }}
            title={order.deliveryAddress.label ?? t('cart.chooseAddress')}
            description={order.deliveryAddress.addressText}
            pinColor={palette.success}
          />
        ) : null}
        {order.status === 'finding_courier' ? (
          <Circle
            center={{
              latitude: order.shop.latitude,
              longitude: order.shop.longitude,
            }}
            radius={circleRadius}
            fillColor="rgba(37,99,235,0.14)"
            strokeColor="rgba(37,99,235,0.32)"
          />
        ) : null}
        {order.live.courierLatitude !== null && order.live.courierLongitude !== null ? (
          <Marker
            coordinate={{
              latitude: order.live.courierLatitude,
              longitude: order.live.courierLongitude,
            }}
            title={order.courier?.name ?? 'Courier'}
            pinColor={palette.accent}
          />
        ) : null}
      </MapView>
    </View>
  );

  const infoBlock = (
    <View style={[styles.infoCol, isDesktop ? styles.infoColDesktop : null]}>
      <Text style={styles.statusLabel}>{t(`order.status.${order.status}`)}</Text>

      <View style={styles.statusCard}>
        <Text style={styles.statusMessage}>
          {order.status === 'pending'
            ? t('order.waitingShop')
            : order.status === 'rejected'
              ? t('order.unavailable')
              : order.status === 'confirmed'
                ? t('order.accepted')
                : order.status === 'preparing'
                  ? t('order.preparing')
                  : order.status === 'finding_courier'
                    ? t('order.findingCourier')
                    : order.status === 'courier_to_shop'
                      ? t('order.courierToShop')
                      : order.status === 'courier_to_client'
                        ? t('order.courierToClient')
                        : t('order.delivered')}
        </Text>

        {order.live.estimatedWaitMinutes ? (
          <Text style={styles.metaText}>
            {t('order.estimatedWait', {
              minutes: order.live.estimatedWaitMinutes,
            })}
          </Text>
        ) : null}

        {order.live.estimatedArrivalMinutes !== null &&
        order.status !== 'pending' &&
        order.status !== 'confirmed' &&
        order.status !== 'preparing' ? (
          <Text style={styles.metaText}>
            {t('order.estimatedEta', {
              minutes: order.live.estimatedArrivalMinutes,
            })}
          </Text>
        ) : null}

        {(order.status === 'confirmed' || order.status === 'preparing') &&
        order.live.preparationProgress !== null ? (
          <View style={styles.progressBlock}>
            <Text style={styles.blockTitle}>{t('order.progressLabel')}</Text>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.max(
                      12,
                      (order.live.preparationProgress ?? progressValue) * 100,
                    )}%`,
                  },
                ]}
              />
            </View>
          </View>
        ) : null}
      </View>

      {!isDesktop ? mapBlock : null}

      {order.courier ? (
        <View style={styles.infoCard}>
          <Text style={styles.blockTitle}>{t('order.courierInfo')}</Text>
          <View style={styles.courierRow}>
            <View style={styles.courierAvatar}>
              <Text style={styles.courierAvatarText}>{order.courier.name.slice(0, 1)}</Text>
            </View>
            <View style={styles.courierMeta}>
              <Text style={styles.infoTitle}>{order.courier.name}</Text>
              <Text style={styles.metaText}>★ {order.courier.rating.toFixed(1)}</Text>
            </View>
            {order.status === 'courier_to_client' ? (
              <Pressable
                onPress={() => void Linking.openURL(`tel:${order.courier?.phone}`)}
                style={styles.callButton}
              >
                <Text style={styles.callButtonText}>{t('common.call')}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      <View style={styles.infoCard}>
        <Text style={styles.blockTitle}>{t('order.shopInfo')}</Text>
        <Text style={styles.infoTitle}>{order.shop.name}</Text>
        <Text style={styles.metaText}>{order.shop.addressText}</Text>
        <Text style={styles.metaText}>★ {order.shop.rating.toFixed(1)}</Text>
      </View>

      <View style={styles.infoCard}>
        <Text style={styles.blockTitle}>{t('order.orderSummary')}</Text>
        {order.items.map((item) => (
          <View key={item.id} style={styles.orderRow}>
            <Text style={styles.orderItemName}>
              {item.product.name} × {item.quantity}
            </Text>
            <Text style={styles.orderItemPrice}>{formatPrice(item.price * item.quantity)}</Text>
          </View>
        ))}
        <View style={styles.divider} />
        <View style={styles.orderRow}>
          <Text style={styles.metaText}>{t('cart.deliveryFee')}</Text>
          <Text style={styles.orderItemPrice}>{formatPrice(order.deliveryPrice)}</Text>
        </View>
        <View style={styles.orderRow}>
          <Text style={styles.totalText}>{t('cart.total')}</Text>
          <Text style={styles.totalText}>{formatPrice(order.totalPrice)}</Text>
        </View>
      </View>

      <View style={styles.infoCard}>
        <Text style={styles.blockTitle}>{t('order.history')}</Text>
        {order.history.map((historyEntry, index) => {
          const isLast = index === order.history.length - 1;
          const isActive = index <= currentStatusIndex;

          return (
            <View key={historyEntry.id} style={styles.historyRow}>
              <View style={styles.historyTimeline}>
                <View style={[styles.historyDot, isActive ? styles.historyDotActive : null]} />
                {!isLast ? (
                  <View style={[styles.historyLine, isActive ? styles.historyLineActive : null]} />
                ) : null}
              </View>
              <View style={styles.historyContent}>
                <Text style={styles.historyTitle}>{t(`order.status.${historyEntry.status}`)}</Text>
                <Text style={styles.historyTime}>
                  {new Date(historyEntry.createdAt).toLocaleString()}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      {order.status === 'delivered' ? (
        <View style={styles.infoCard}>
          <Text style={styles.successTitle}>{t('order.delivered')}</Text>
          <Text style={styles.metaText}>{t('order.cashReminder')}</Text>

          <View style={styles.ratingGroup}>
            <Text style={styles.blockTitle}>{t('order.rateShop')}</Text>
            <StarRating value={shopRating} onChange={setShopRating} />
            <TextField
              label={t('order.shopComment')}
              placeholder={t('placeholders.ratingComment')}
              value={shopComment}
              onChangeText={setShopComment}
              multiline
              style={styles.commentInput}
            />
          </View>

          <View style={styles.ratingGroup}>
            <Text style={styles.blockTitle}>{t('order.rateCourier')}</Text>
            <StarRating value={courierRating} onChange={setCourierRating} />
            <TextField
              label={t('order.courierComment')}
              placeholder={t('placeholders.ratingComment')}
              value={courierComment}
              onChangeText={setCourierComment}
              multiline
              style={styles.commentInput}
            />
          </View>

          <PrimaryButton
            label={t('order.sendRating')}
            onPress={() => void handleSubmitRating()}
            loading={savingRating}
          />
          <PrimaryButton
            label={t('common.later')}
            onPress={() => navigation.navigate('Home')}
            variant="ghost"
          />
        </View>
      ) : null}

      {order.status === 'rejected' ? (
        <View style={styles.infoCard}>
          <Text style={styles.errorText}>
            {order.live.rejectionMessage ?? t('order.unavailable')}
          </Text>
          <PrimaryButton
            label={t('common.close')}
            onPress={() => navigation.navigate('Home')}
            variant="ghost"
          />
        </View>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={[styles.content, isDesktop ? styles.contentDesktop : null]}>
        <View style={styles.headerRow}>
          <BackButton
            onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Home'))}
          />
          <Text style={styles.title}>{t('order.trackingTitle')}</Text>
        </View>

        <View style={isDesktop ? styles.splitRow : styles.splitColumn}>
          {isDesktop ? mapBlock : null}
          {infoBlock}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: palette.background,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: spacing.xl,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  contentDesktop: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  title: {
    color: palette.text,
    fontSize: 22,
    fontWeight: '800',
  },
  splitRow: {
    flexDirection: 'row',
    gap: spacing.xl,
    alignItems: 'flex-start',
  },
  splitColumn: {
    gap: spacing.lg,
  },
  infoCol: {
    gap: spacing.lg,
  },
  infoColDesktop: {
    flex: 1,
    maxWidth: 440,
  },
  statusLabel: {
    color: palette.primary,
    fontSize: 14,
    fontWeight: '800',
  },
  statusCard: {
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    gap: spacing.md,
  },
  statusMessage: {
    color: palette.text,
    fontSize: 19,
    lineHeight: 26,
    fontWeight: '800',
  },
  metaText: {
    color: palette.textMuted,
    fontSize: 14,
    lineHeight: 22,
  },
  progressBlock: {
    gap: spacing.sm,
  },
  progressTrack: {
    width: '100%',
    height: 12,
    borderRadius: radius.pill,
    backgroundColor: palette.surfaceMuted,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: palette.primary,
  },
  mapCard: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: palette.surface,
  },
  mapCardDesktop: {
    flex: 1.3,
    alignSelf: 'stretch',
  },
  map: {
    height: 260,
  },
  mapDesktop: {
    height: '100%',
    minHeight: 560,
  },
  infoCard: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    gap: spacing.sm,
  },
  blockTitle: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '800',
  },
  infoTitle: {
    color: palette.text,
    fontSize: 17,
    fontWeight: '800',
  },
  courierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  courierAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: palette.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  courierAvatarText: {
    color: palette.primaryDark,
    fontSize: 18,
    fontWeight: '800',
  },
  courierMeta: {
    flex: 1,
    gap: 2,
  },
  callButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callButtonText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
  },
  orderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  orderItemName: {
    flex: 1,
    color: palette.text,
    fontSize: 15,
  },
  orderItemPrice: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  totalText: {
    color: palette.primaryDark,
    fontSize: 17,
    fontWeight: '800',
  },
  divider: {
    height: 1,
    backgroundColor: palette.surfaceMuted,
  },
  historyRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  historyTimeline: {
    alignItems: 'center',
  },
  historyDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: palette.surface,
    borderWidth: 2,
    borderColor: palette.border,
    marginTop: 3,
  },
  historyDotActive: {
    backgroundColor: palette.primary,
    borderColor: palette.primary,
  },
  historyLine: {
    width: 2,
    flex: 1,
    minHeight: 20,
    backgroundColor: palette.border,
  },
  historyLineActive: {
    backgroundColor: palette.primary,
  },
  historyContent: {
    flex: 1,
    paddingBottom: spacing.md,
  },
  historyTitle: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  historyTime: {
    color: palette.textMuted,
    fontSize: 13,
    marginTop: 2,
  },
  successTitle: {
    color: palette.success,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800',
  },
  ratingGroup: {
    gap: spacing.xs,
  },
  commentInput: {
    minHeight: 96,
    paddingTop: spacing.md,
    textAlignVertical: 'top',
  },
  starsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  starButton: {
    paddingVertical: 4,
  },
  star: {
    color: palette.border,
    fontSize: 32,
  },
  starActive: {
    color: '#F59E0B',
  },
  errorText: {
    color: palette.danger,
    fontSize: 16,
    fontWeight: '700',
  },
});
