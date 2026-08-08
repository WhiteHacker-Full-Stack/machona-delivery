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

import { palette, radius, spacing } from '../constants/theme';
import { useCourierApp } from '../context/AppContext';
import { courierApi } from '../services/api';
import { CourierDeliveryHistoryResponse, CourierReportRange, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'History'>;

const ranges: CourierReportRange[] = ['today', 'week', 'month'];

const formatPrice = (value: number) =>
  new Intl.NumberFormat('uz-UZ').format(value).replaceAll(',', ' ') + " so'm";

const formatDistance = (value: number | null) =>
  value === null ? '—' : value >= 1000 ? `${(value / 1000).toFixed(2)} km` : `${value} m`;

export const HistoryScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const { session, locale } = useCourierApp();
  const [range, setRange] = useState<CourierReportRange>('week');
  const [loading, setLoading] = useState(true);
  const [payload, setPayload] = useState<CourierDeliveryHistoryResponse | null>(null);

  useEffect(() => {
    if (!session) {
      return;
    }

    const load = async () => {
      try {
        setLoading(true);
        const response = await courierApi.getDeliveryHistory(range, locale, session.token);
        setPayload(response);
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, [locale, range, session]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backPill}>
          <Text style={styles.backText}>{t('common.back')}</Text>
        </Pressable>

        <Text style={styles.title}>{t('history.title')}</Text>
        <View style={styles.filterRow}>
          {ranges.map((item) => {
            const active = item === range;

            return (
              <Pressable
                key={item}
                onPress={() => setRange(item)}
                style={[styles.filterChip, active ? styles.filterChipActive : null]}
              >
                <Text style={[styles.filterText, active ? styles.filterTextActive : null]}>
                  {t(`history.range.${item}`)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {loading ? (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color={palette.primary} />
          </View>
        ) : payload?.deliveries.length ? (
          payload.deliveries.map((delivery) => (
            <View key={delivery.id} style={styles.card}>
              <Text style={styles.cardTitle}>
                {delivery.shopName} {'->'} {delivery.customerAddress}
              </Text>
              <Text style={styles.meta}>{new Date(delivery.dateTime).toLocaleString()}</Text>
              <Text style={styles.meta}>
                {t('history.distance')}: {formatDistance(delivery.distanceMeters)}
              </Text>
              <Text style={styles.meta}>
                {t('history.deliveryPrice')}: {formatPrice(delivery.deliveryPrice)}
              </Text>
              <Text style={styles.meta}>
                {t('history.courierShare')}: {formatPrice(delivery.courierShare)}
              </Text>
              <Text style={styles.meta}>
                {t('history.platformFee')}: {formatPrice(delivery.platformFee)}
              </Text>
              <Text style={styles.meta}>
                {t('history.status')}: {t(`history.statusValue.${delivery.status}`)}
              </Text>
              <Text style={styles.meta}>
                {t('history.customerRating')}: {delivery.customerRating ?? '—'}
              </Text>
              <Text style={styles.meta}>
                {t('history.duration')}: {delivery.durationMinutes ?? '—'} min
              </Text>
            </View>
          ))
        ) : (
          <View style={styles.card}>
            <Text style={styles.meta}>{t('history.empty')}</Text>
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
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
  },
  filterChipActive: {
    backgroundColor: palette.primary,
    borderColor: palette.primary,
  },
  filterText: {
    color: palette.text,
    fontWeight: '700',
  },
  filterTextActive: {
    color: palette.surface,
  },
  loader: {
    minHeight: 240,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    gap: 6,
  },
  cardTitle: {
    color: palette.text,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '800',
  },
  meta: {
    color: palette.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
});
