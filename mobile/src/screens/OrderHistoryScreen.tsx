import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { BackButton } from '../components/BackButton';
import { CategoryChip } from '../components/CategoryChip';
import { palette, radius, spacing } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { formatPrice } from '../lib/delivery';
import { gridColumns, useBreakpoint } from '../lib/responsive';
import { ApiRequestError, orderApi } from '../services/api';
import { OrderHistoryFilter, OrderHistorySummary, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'OrderHistory'>;

export const OrderHistoryScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const { session, locale } = useAppContext();
  const breakpoint = useBreakpoint();
  const columns = gridColumns(breakpoint, 1, 2, 2);
  const [filter, setFilter] = useState<OrderHistoryFilter>('all');
  const [orders, setOrders] = useState<OrderHistorySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadOrders = async () => {
      if (!session) {
        return;
      }

      try {
        setLoading(true);
        const response = await orderApi.list(filter, locale, session.token);
        setOrders(response);
        setError(null);
      } catch (requestError) {
        if (requestError instanceof ApiRequestError) {
          setError(t(`errors.${requestError.code}`));
        } else {
          setError(t('errors.UNKNOWN_ERROR'));
        }
      } finally {
        setLoading(false);
      }
    };

    void loadOrders();
  }, [filter, locale, session, t]);

  if (!session || loading) {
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
      <ScrollView contentContainerStyle={[styles.content, breakpoint.isDesktop ? styles.contentDesktop : null]}>
        <View style={styles.headerRow}>
          <BackButton onPress={() => navigation.goBack()} />
          <Text style={styles.screenTitle}>{t('history.title')}</Text>
        </View>

        <Text style={styles.subtitle}>{t('history.subtitle')}</Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <CategoryChip
            label={t('history.all')}
            active={filter === 'all'}
            onPress={() => setFilter('all')}
          />
          <CategoryChip
            label={t('history.completed')}
            active={filter === 'completed'}
            onPress={() => setFilter('completed')}
          />
          <CategoryChip
            label={t('history.cancelled')}
            active={filter === 'cancelled'}
            onPress={() => setFilter('cancelled')}
          />
        </ScrollView>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {orders.length ? (
          <View style={styles.grid}>
            {orders.map((order) => {
              const hiddenItemsCount = Math.max(0, order.items.length - 2);

              return (
                <View key={order.id} style={columns === 1 ? styles.cellFull : styles.cellHalf}>
                  <Pressable
                    onPress={() => navigation.navigate('OrderTracking', { orderId: order.id })}
                    style={styles.orderCard}
                  >
                    <View style={styles.orderHeader}>
                      <Text style={styles.orderDate}>
                        {new Date(order.createdAt).toLocaleString()}
                      </Text>
                      <View style={styles.statusBadge}>
                        <Text style={styles.statusText}>{t(`order.status.${order.status}`)}</Text>
                      </View>
                    </View>

                    <Text style={styles.shopName}>{order.shop.name}</Text>
                    <View style={styles.itemsBlock}>
                      {order.items.slice(0, 2).map((item) => (
                        <Text key={item.id} style={styles.itemText}>
                          {item.productName} × {item.quantity}
                        </Text>
                      ))}
                      {hiddenItemsCount > 0 ? (
                        <Text style={styles.moreItems}>
                          {t('history.moreItems', { count: hiddenItemsCount })}
                        </Text>
                      ) : null}
                    </View>

                    <View style={styles.metaBlock}>
                      <Text style={styles.metaText}>
                        {t('history.deliveryFee')}: {formatPrice(order.deliveryPrice)}
                      </Text>
                      <Text style={styles.totalText}>{formatPrice(order.totalPrice)}</Text>
                    </View>

                    {order.courier ? (
                      <Text style={styles.metaText}>
                        {t('history.courier')}: {order.courier.name}
                      </Text>
                    ) : null}

                    {order.rating ? (
                      <Text style={styles.metaText}>
                        {t('history.shopRating')}: {order.rating.shopRating ?? '-'}  |  {t('history.courierRating')}:{' '}
                        {order.rating.courierRating ?? '-'}
                      </Text>
                    ) : null}

                    <Text style={styles.linkText}>{t('history.openDetails')}</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>{t('history.empty')}</Text>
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
    maxWidth: 1120,
    width: '100%',
    alignSelf: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  screenTitle: {
    color: palette.text,
    fontSize: 20,
    fontWeight: '800',
  },
  subtitle: {
    color: palette.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  error: {
    color: palette.danger,
    fontSize: 14,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.md,
  },
  cellFull: {
    width: '100%',
  },
  cellHalf: {
    width: '48.5%',
  },
  orderCard: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    gap: spacing.sm,
  },
  orderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  orderDate: {
    color: palette.textMuted,
    fontSize: 13,
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: palette.primarySoft,
  },
  statusText: {
    color: palette.primaryDark,
    fontSize: 12,
    fontWeight: '800',
  },
  shopName: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '800',
  },
  itemsBlock: {
    gap: 4,
  },
  itemText: {
    color: palette.text,
    fontSize: 14,
  },
  moreItems: {
    color: palette.textMuted,
    fontSize: 13,
  },
  metaBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  metaText: {
    color: palette.textMuted,
    fontSize: 14,
  },
  totalText: {
    color: palette.primaryDark,
    fontSize: 18,
    fontWeight: '800',
  },
  linkText: {
    color: palette.primary,
    fontSize: 14,
    fontWeight: '800',
    marginTop: spacing.xs,
  },
  emptyCard: {
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
  },
  emptyText: {
    color: palette.textMuted,
    fontSize: 15,
  },
});
