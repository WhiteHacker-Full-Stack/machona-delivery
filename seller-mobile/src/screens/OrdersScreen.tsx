import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useIsFocused } from '@react-navigation/native';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { PrimaryButton } from '../components/PrimaryButton';
import { TextField } from '../components/TextField';
import { palette, radius, spacing } from '../constants/theme';
import { useSellerApp } from '../context/AppContext';
import { ApiRequestError } from '../services/api';
import { RootStackParamList, SellerHistoryRange, SellerOrderDetails } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Orders'>;

const historyRanges: SellerHistoryRange[] = ['today', 'week', 'month'];

const formatPrice = (value: number) =>
  new Intl.NumberFormat('uz-UZ').format(value).replaceAll(',', ' ') + " so'm";

const formatStatusKey = (status: SellerOrderDetails['status']) => `orders.status.${status}`;

const getSecondsLeft = (isoDate: string | null) => {
  if (!isoDate) {
    return null;
  }

  return Math.max(0, Math.floor((new Date(isoDate).getTime() - Date.now()) / 1000));
};

export const OrdersScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const {
    ordersDashboard,
    ordersLoading,
    orderActionLoadingId,
    historyRange,
    setHistoryRange,
    refreshOrders,
    markOrderReady,
    sendOrderWarning,
  } = useSellerApp();
  const isFocused = useIsFocused();
  const [customReasonOrderId, setCustomReasonOrderId] = useState<string | null>(null);
  const [customReason, setCustomReason] = useState('');
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!isFocused) {
      return;
    }

    void refreshOrders(historyRange);
  }, [historyRange, isFocused]);

  const stats = useMemo(
    () => ordersDashboard?.stats ?? { totalOrders: 0, averageRating: null },
    [ordersDashboard],
  );

  const showRequestError = (error: unknown) => {
    if (error instanceof ApiRequestError) {
      Alert.alert(t('common.appName'), t(`errors.${error.code}`));
      return;
    }

    Alert.alert(t('common.appName'), t('errors.UNKNOWN_ERROR'));
  };

  const pendingCount = ordersDashboard?.pendingOrders.length ?? 0;
  const activeOrders = ordersDashboard?.activeOrders ?? [];
  const historyOrders = ordersDashboard?.historyOrders ?? [];

  if (ordersLoading && !ordersDashboard) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backPill}>
            <Text style={styles.backText}>{t('common.back')}</Text>
          </Pressable>
        </View>

        <Text style={styles.title}>{t('orders.title')}</Text>
        <Text style={styles.subtitle}>{t('orders.subtitle')}</Text>

        <View style={styles.highlightCard}>
          <Text style={styles.highlightCount}>{pendingCount}</Text>
          <Text style={styles.highlightTitle}>{t('orders.pendingQueue')}</Text>
          <Text style={styles.highlightMeta}>{t('orders.pendingQueueHint')}</Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{t('orders.activeOrders')}</Text>
          {activeOrders.length ? (
            activeOrders.map((order) => {
              const prepSecondsLeft = getSecondsLeft(order.live.preparationDeadlineAt);
              const arrivalSecondsLeft = getSecondsLeft(
                order.live.estimatedArrivalMinutes !== null
                  ? new Date(now + order.live.estimatedArrivalMinutes * 60 * 1000).toISOString()
                  : null,
              );

              return (
                <View key={order.id} style={styles.orderCard}>
                  <View style={styles.orderHeader}>
                    <View style={styles.orderMeta}>
                      <Text style={styles.customerName}>{order.customer.name}</Text>
                      <Text style={styles.orderDate}>
                        {new Date(order.createdAt).toLocaleString()}
                      </Text>
                    </View>
                    <View style={styles.statusBadge}>
                      <Text style={styles.statusText}>{t(formatStatusKey(order.status))}</Text>
                    </View>
                  </View>

                  {order.items.map((item) => (
                    <View key={item.id} style={styles.itemRow}>
                      <View style={styles.itemMeta}>
                        <Image source={{ uri: item.product.imageUrl }} style={styles.itemImage} />
                        <View style={styles.itemTextWrap}>
                          <Text style={styles.itemName}>{item.product.name}</Text>
                          <Text style={styles.itemMetaText}>
                            {item.quantity} x {formatPrice(item.price)}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.itemTotal}>{formatPrice(item.price * item.quantity)}</Text>
                    </View>
                  ))}

                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>{t('orders.orderTotal')}</Text>
                    <Text style={styles.summaryValue}>{formatPrice(order.totalPrice)}</Text>
                  </View>

                  {prepSecondsLeft !== null &&
                  (order.status === 'confirmed' || order.status === 'preparing') ? (
                    <Text
                      style={[
                        styles.timerText,
                        order.live.isWarning ? styles.warningText : null,
                      ]}
                    >
                      {t('orders.preparationTimer', {
                        seconds: prepSecondsLeft,
                      })}
                    </Text>
                  ) : null}

                  {arrivalSecondsLeft !== null &&
                  ['finding_courier', 'courier_to_shop', 'courier_to_client'].includes(order.status) ? (
                    <Text style={styles.timerText}>
                      {t('orders.courierEta', {
                        minutes: order.live.estimatedArrivalMinutes ?? 0,
                      })}
                    </Text>
                  ) : null}

                  {order.courier ? (
                    <View style={styles.courierCard}>
                      <Text style={styles.courierName}>{order.courier.name}</Text>
                      <Text style={styles.orderDate}>
                        {t('orders.rating')}: {order.courier.rating.toFixed(1)} • {order.courier.phone}
                      </Text>
                    </View>
                  ) : null}

                  {(order.status === 'confirmed' || order.status === 'preparing') &&
                  order.live.isWarning ? (
                    <View style={styles.warningCard}>
                      <Text style={styles.warningTitle}>{t('orders.warningTitle')}</Text>
                      <View style={styles.warningActions}>
                        <PrimaryButton
                          label={t('orders.readyIn5')}
                          onPress={() => {
                            void sendOrderWarning(order.id, '5_minutes').catch(showRequestError);
                          }}
                          variant="ghost"
                          loading={orderActionLoadingId === order.id}
                        />
                        <PrimaryButton
                          label={t('orders.readyIn10')}
                          onPress={() => {
                            void sendOrderWarning(order.id, '10_minutes').catch(showRequestError);
                          }}
                          variant="ghost"
                          loading={orderActionLoadingId === order.id}
                        />
                      </View>
                      {customReasonOrderId === order.id ? (
                        <>
                          <TextField
                            label={t('orders.customReason')}
                            placeholder={t('orders.customReasonPlaceholder')}
                            value={customReason}
                            onChangeText={setCustomReason}
                            multiline
                            style={styles.reasonInput}
                          />
                          <PrimaryButton
                            label={t('orders.sendReason')}
                            onPress={() => {
                              void sendOrderWarning(
                                order.id,
                                'other',
                                customReason || t('orders.otherReasonFallback'),
                              )
                                .then(() => {
                                  setCustomReasonOrderId(null);
                                  setCustomReason('');
                                })
                                .catch(showRequestError);
                            }}
                            loading={orderActionLoadingId === order.id}
                          />
                        </>
                      ) : (
                        <PrimaryButton
                          label={t('orders.otherReason')}
                          onPress={() => {
                            setCustomReasonOrderId(order.id);
                            setCustomReason('');
                          }}
                          variant="ghost"
                        />
                      )}
                    </View>
                  ) : null}

                  {order.status === 'confirmed' || order.status === 'preparing' ? (
                    <PrimaryButton
                      label={t('orders.markReady')}
                      onPress={() => {
                        void markOrderReady(order.id).catch(showRequestError);
                      }}
                      loading={orderActionLoadingId === order.id}
                    />
                  ) : null}
                </View>
              );
            })
          ) : (
            <Text style={styles.emptyText}>{t('orders.activeEmpty')}</Text>
          )}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{t('orders.historyTitle')}</Text>

          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{stats.totalOrders}</Text>
              <Text style={styles.statLabel}>{t('orders.totalOrders')}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>
                {stats.averageRating !== null ? stats.averageRating.toFixed(1) : '-'}
              </Text>
              <Text style={styles.statLabel}>{t('orders.averageRating')}</Text>
            </View>
          </View>

          <View style={styles.filterRow}>
            {historyRanges.map((range) => (
              <Pressable
                key={range}
                onPress={() => setHistoryRange(range)}
                style={[
                  styles.filterChip,
                  historyRange === range ? styles.filterChipActive : null,
                ]}
              >
                <Text
                  style={[
                    styles.filterLabel,
                    historyRange === range ? styles.filterLabelActive : null,
                  ]}
                >
                  {t(`orders.ranges.${range}`)}
                </Text>
              </Pressable>
            ))}
          </View>

          {historyOrders.length ? (
            historyOrders.map((order) => (
              <View key={order.id} style={styles.historyCard}>
                <View style={styles.orderHeader}>
                  <View style={styles.orderMeta}>
                    <Text style={styles.customerName}>{new Date(order.createdAt).toLocaleString()}</Text>
                    <Text style={styles.orderDate}>{order.customer.name}</Text>
                  </View>
                  <View style={styles.statusBadge}>
                    <Text style={styles.statusText}>{t(formatStatusKey(order.status))}</Text>
                  </View>
                </View>

                <Text style={styles.orderDate}>
                  {order.items
                    .slice(0, 2)
                    .map((item) => `${item.product.name} x${item.quantity}`)
                    .join(', ')}
                </Text>
                {order.items.length > 2 ? (
                  <Text style={styles.orderDate}>
                    +{order.items.length - 2} {t('orders.moreItems')}
                  </Text>
                ) : null}
                <Text style={styles.summaryValue}>{formatPrice(order.totalPrice)}</Text>
                <Text style={styles.orderDate}>
                  {t('orders.courier')}: {order.courier?.name ?? '—'}
                </Text>
                <Text style={styles.orderDate}>
                  {t('orders.rating')}:{' '}
                  {order.rating?.shopRating ?? '-'} / {order.rating?.courierRating ?? '-'}
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>{t('orders.historyEmpty')}</Text>
          )}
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
  headerRow: {
    flexDirection: 'row',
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
  highlightCard: {
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: palette.primary,
    gap: spacing.xs,
  },
  highlightCount: {
    color: palette.surface,
    fontSize: 42,
    fontWeight: '900',
  },
  highlightTitle: {
    color: palette.surface,
    fontSize: 20,
    fontWeight: '800',
  },
  highlightMeta: {
    color: '#DCFCE7',
    fontSize: 14,
    lineHeight: 20,
  },
  sectionCard: {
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
  orderCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceMuted,
    gap: spacing.md,
  },
  historyCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceMuted,
    gap: spacing.sm,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  orderMeta: {
    flex: 1,
    gap: 4,
  },
  customerName: {
    color: palette.text,
    fontSize: 17,
    fontWeight: '800',
  },
  orderDate: {
    color: palette.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  statusBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: palette.surface,
  },
  statusText: {
    color: palette.primaryDark,
    fontSize: 12,
    fontWeight: '800',
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  itemMeta: {
    flexDirection: 'row',
    flex: 1,
    gap: spacing.md,
    alignItems: 'center',
  },
  itemImage: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    backgroundColor: palette.surface,
  },
  itemTextWrap: {
    flex: 1,
    gap: 4,
  },
  itemName: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  itemMetaText: {
    color: palette.textMuted,
    fontSize: 13,
  },
  itemTotal: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '800',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    color: palette.textMuted,
    fontSize: 14,
  },
  summaryValue: {
    color: palette.primaryDark,
    fontSize: 18,
    fontWeight: '900',
  },
  timerText: {
    color: palette.primaryDark,
    fontSize: 14,
    fontWeight: '800',
  },
  warningText: {
    color: '#B45309',
  },
  warningCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: '#FEF3C7',
    gap: spacing.sm,
  },
  warningTitle: {
    color: '#92400E',
    fontSize: 15,
    fontWeight: '800',
  },
  warningActions: {
    gap: spacing.sm,
  },
  courierCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: palette.surface,
    gap: 4,
  },
  courierName: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '800',
  },
  reasonInput: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  statCard: {
    flex: 1,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceMuted,
    gap: 6,
  },
  statValue: {
    color: palette.primaryDark,
    fontSize: 24,
    fontWeight: '900',
  },
  statLabel: {
    color: palette.textMuted,
    fontSize: 13,
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
  },
  filterChipActive: {
    backgroundColor: palette.primary,
    borderColor: palette.primary,
  },
  filterLabel: {
    color: palette.primaryDark,
    fontSize: 13,
    fontWeight: '700',
  },
  filterLabelActive: {
    color: palette.surface,
  },
  emptyText: {
    color: palette.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
});
