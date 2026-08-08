import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import {
  Alert,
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
import { TextField } from '../components/TextField';
import { palette, radius, spacing } from '../constants/theme';
import { useCourierApp } from '../context/AppContext';
import { promptExternalNavigation } from '../lib/maps';
import { ApiRequestError } from '../services/api';
import { RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'ActiveOrder'>;

const formatPrice = (value: number) =>
  new Intl.NumberFormat('uz-UZ').format(value).replaceAll(',', ' ') + " so'm";

export const ActiveOrderScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const {
    activeOrder,
    orderActionLoadingId,
    markArrived,
    markPickedUp,
    markDelivered,
    sendWarning,
  } = useCourierApp();
  const [customWarning, setCustomWarning] = useState('');

  const mapRegion = useMemo(() => {
    if (!activeOrder) {
      return {
        latitude: 41.3111,
        longitude: 69.2797,
        latitudeDelta: 0.08,
        longitudeDelta: 0.08,
      };
    }

    const targetLatitude =
      activeOrder.stage === 'to_client'
        ? (activeOrder.deliveryAddress.latitude ?? activeOrder.shop.latitude)
        : activeOrder.shop.latitude;
    const targetLongitude =
      activeOrder.stage === 'to_client'
        ? (activeOrder.deliveryAddress.longitude ?? activeOrder.shop.longitude)
        : activeOrder.shop.longitude;
    const courierLatitude = activeOrder.live.courierLatitude ?? activeOrder.shop.latitude;
    const courierLongitude = activeOrder.live.courierLongitude ?? activeOrder.shop.longitude;

    return {
      latitude: (courierLatitude + targetLatitude) / 2,
      longitude: (courierLongitude + targetLongitude) / 2,
      latitudeDelta: Math.max(0.04, Math.abs(courierLatitude - targetLatitude) * 2 + 0.02),
      longitudeDelta: Math.max(0.04, Math.abs(courierLongitude - targetLongitude) * 2 + 0.02),
    };
  }, [activeOrder]);

  const handleWarning = async (response: 'traffic' | '5_minutes' | 'other') => {
    if (!activeOrder) {
      return;
    }

    try {
      await sendWarning(activeOrder.id, response, response === 'other' ? customWarning : undefined);
      if (response === 'other') {
        setCustomWarning('');
      }
      Alert.alert(t('common.appName'), t('orders.warningSent'));
    } catch (error) {
      if (error instanceof ApiRequestError) {
        Alert.alert(t('common.appName'), t(`errors.${error.code}`));
        return;
      }

      Alert.alert(t('common.appName'), t('errors.UNKNOWN_ERROR'));
    }
  };

  if (!activeOrder) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centered}>
          <Text style={styles.emptyText}>{t('orders.noActiveOrder')}</Text>
          <PrimaryButton label={t('common.back')} onPress={() => navigation.goBack()} variant="ghost" />
        </View>
      </SafeAreaView>
    );
  }

  const isLoading = orderActionLoadingId === activeOrder.id;
  const targetLatitude =
    activeOrder.stage === 'to_client'
      ? activeOrder.deliveryAddress.latitude
      : activeOrder.shop.latitude;
  const targetLongitude =
    activeOrder.stage === 'to_client'
      ? activeOrder.deliveryAddress.longitude
      : activeOrder.shop.longitude;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backPill}>
          <Text style={styles.backText}>{t('common.back')}</Text>
        </Pressable>
        <PrimaryButton
          label={t('map.openMap')}
          onPress={() => navigation.navigate('Map')}
          variant="ghost"
        />

        <Text style={styles.title}>{t('orders.activeTitle')}</Text>
        <Text style={styles.subtitle}>{t(`orders.stage.${activeOrder.stage}`)}</Text>

        <View style={styles.mapCard}>
          <MapView style={styles.map} region={mapRegion}>
            <Marker
              coordinate={{
                latitude: activeOrder.shop.latitude,
                longitude: activeOrder.shop.longitude,
              }}
              pinColor={palette.primary}
              title={activeOrder.shop.name}
            />
            {activeOrder.deliveryAddress.latitude !== null && activeOrder.deliveryAddress.longitude !== null ? (
              <Marker
                coordinate={{
                  latitude: activeOrder.deliveryAddress.latitude,
                  longitude: activeOrder.deliveryAddress.longitude,
                }}
                pinColor={palette.success}
                title={activeOrder.customer.name}
              />
            ) : null}
            {activeOrder.live.courierLatitude !== null && activeOrder.live.courierLongitude !== null ? (
              <Marker
                coordinate={{
                  latitude: activeOrder.live.courierLatitude,
                  longitude: activeOrder.live.courierLongitude,
                }}
                pinColor="#111827"
                title="Courier"
              />
            ) : null}
            {activeOrder.live.courierLatitude !== null &&
            activeOrder.live.courierLongitude !== null &&
            targetLatitude !== null &&
            targetLongitude !== null ? (
              <Polyline
                coordinates={[
                  {
                    latitude: activeOrder.live.courierLatitude,
                    longitude: activeOrder.live.courierLongitude,
                  },
                  {
                    latitude: targetLatitude,
                    longitude: targetLongitude,
                  },
                ]}
                strokeColor={palette.primary}
                strokeWidth={4}
              />
            ) : null}
          </MapView>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('orders.tripDetails')}</Text>
          <Text style={styles.meta}>{activeOrder.shop.name}</Text>
          <Text style={styles.meta}>{activeOrder.shop.addressText}</Text>
          <Text style={styles.meta}>
            {t('orders.courierToShop')}: {activeOrder.distances.courierToShopMeters !== null
              ? `${(activeOrder.distances.courierToShopMeters / 1000).toFixed(2)} km`
              : '—'}
          </Text>
          <Text style={styles.meta}>
            {t('orders.shopToClient')}: {activeOrder.distances.shopToClientMeters !== null
              ? `${(activeOrder.distances.shopToClientMeters / 1000).toFixed(2)} km`
              : '—'}
          </Text>
          <Text style={styles.meta}>
            {t('orders.deliveryFee')}: {formatPrice(activeOrder.payout.deliveryPrice)}
          </Text>
          <Text style={styles.share}>
            {t('orders.courierShare')}: {formatPrice(activeOrder.payout.courierShare)}
          </Text>
          {activeOrder.live.estimatedArrivalMinutes !== null ? (
            <Text style={styles.eta}>
              {t('orders.eta')}: {activeOrder.live.estimatedArrivalMinutes} min
            </Text>
          ) : null}
        </View>

        {activeOrder.stage === 'to_shop' ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t('orders.stage.to_shop')}</Text>
            <Text style={styles.meta}>{activeOrder.shop.phone}</Text>
            <PrimaryButton
              label={t('orders.openNavigation')}
              onPress={() =>
                void promptExternalNavigation(
                  {
                    latitude: activeOrder.shop.latitude,
                    longitude: activeOrder.shop.longitude,
                  },
                  t('map.navigationChoice'),
                )
              }
              variant="ghost"
            />
            <PrimaryButton
              label={t('orders.arrived')}
              onPress={() => void markArrived(activeOrder.id)}
              loading={isLoading}
            />
          </View>
        ) : null}

        {activeOrder.stage === 'pickup' ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t('orders.stage.pickup')}</Text>
            {activeOrder.items.map((item) => (
              <View key={item.id} style={styles.itemRow}>
                <Text style={styles.itemName}>{item.product.name} × {item.quantity}</Text>
                <Text style={styles.itemPrice}>{formatPrice(item.price * item.quantity)}</Text>
              </View>
            ))}
            <PrimaryButton
              label={t('orders.pickedUp')}
              onPress={() => void markPickedUp(activeOrder.id)}
              loading={isLoading}
            />
          </View>
        ) : null}

        {activeOrder.stage === 'to_client' ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t('orders.stage.to_client')}</Text>
            <Text style={styles.meta}>{activeOrder.customer.name}</Text>
            <Text style={styles.meta}>{activeOrder.customer.phone}</Text>
            <Text style={styles.meta}>{activeOrder.deliveryAddress.addressText}</Text>
            {activeOrder.deliveryAddress.latitude !== null && activeOrder.deliveryAddress.longitude !== null ? (
              <PrimaryButton
                label={t('orders.openNavigation')}
                onPress={() =>
                  void promptExternalNavigation(
                    {
                      latitude: activeOrder.deliveryAddress.latitude!,
                      longitude: activeOrder.deliveryAddress.longitude!,
                    },
                    t('map.navigationChoice'),
                  )
                }
                variant="ghost"
              />
            ) : null}
            <PrimaryButton
              label={t('orders.delivered')}
              onPress={() => void markDelivered(activeOrder.id)}
              loading={isLoading}
            />
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('orders.warningSection')}</Text>
          <View style={styles.warningRow}>
            <PrimaryButton
              label={t('orders.warningTraffic')}
              onPress={() => void handleWarning('traffic')}
              variant="ghost"
            />
            <PrimaryButton
              label={t('orders.warningFive')}
              onPress={() => void handleWarning('5_minutes')}
              variant="ghost"
            />
          </View>
          <TextField
            label={t('orders.warningOther')}
            placeholder={t('orders.warningPlaceholder')}
            value={customWarning}
            onChangeText={setCustomWarning}
            multiline
            style={styles.warningInput}
          />
          <PrimaryButton
            label={t('orders.sendWarning')}
            onPress={() => void handleWarning('other')}
            loading={isLoading}
          />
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
    padding: spacing.xl,
    gap: spacing.lg,
  },
  emptyText: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '700',
  },
  content: {
    padding: spacing.xl,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  backPill: {
    alignSelf: 'flex-start',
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
  title: {
    color: palette.text,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '900',
  },
  subtitle: {
    color: palette.primary,
    fontSize: 16,
    fontWeight: '800',
  },
  mapCard: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: palette.surface,
  },
  map: {
    height: 260,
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
  share: {
    color: palette.success,
    fontSize: 17,
    fontWeight: '900',
  },
  eta: {
    color: palette.primary,
    fontSize: 15,
    fontWeight: '800',
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  itemName: {
    flex: 1,
    color: palette.text,
    fontSize: 15,
  },
  itemPrice: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  warningRow: {
    gap: spacing.sm,
  },
  warningInput: {
    minHeight: 96,
    paddingTop: spacing.md,
    textAlignVertical: 'top',
  },
});
