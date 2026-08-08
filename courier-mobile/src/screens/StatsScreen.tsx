import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BarChart, LineChart } from 'react-native-chart-kit';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { palette, radius, spacing } from '../constants/theme';
import { useCourierApp } from '../context/AppContext';
import { courierApi } from '../services/api';
import { CourierReportRange, CourierStatsResponse, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Stats'>;

const ranges: CourierReportRange[] = ['today', 'week', 'month'];
const chartWidth = Dimensions.get('window').width - spacing.xl * 2 - spacing.lg * 2;

const chartConfig = {
  backgroundGradientFrom: '#FFFFFF',
  backgroundGradientTo: '#FFFFFF',
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(220, 38, 38, ${opacity})`,
  labelColor: (opacity = 1) => `rgba(63, 18, 18, ${opacity})`,
  propsForDots: {
    r: '4',
    strokeWidth: '2',
    stroke: palette.accent,
  },
};

const formatPrice = (value: number) =>
  new Intl.NumberFormat('uz-UZ').format(value).replaceAll(',', ' ') + " so'm";

export const StatsScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const { session, locale } = useCourierApp();
  const [range, setRange] = useState<CourierReportRange>('week');
  const [loading, setLoading] = useState(true);
  const [payload, setPayload] = useState<CourierStatsResponse | null>(null);

  useEffect(() => {
    if (!session) {
      return;
    }

    const load = async () => {
      try {
        setLoading(true);
        const response = await courierApi.getStats(range, locale, session.token);
        setPayload(response);
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, [locale, range, session]);

  const dailyLabels = useMemo(
    () => payload?.daily.map((item) => item.label) ?? [t('stats.noData')],
    [payload, t],
  );
  const deliverySeries = useMemo(
    () => payload?.daily.map((item) => item.deliveries) ?? [0],
    [payload],
  );
  const earnedSeries = useMemo(
    () => payload?.daily.map((item) => item.earned || 0) ?? [0],
    [payload],
  );

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backPill}>
          <Text style={styles.backText}>{t('common.back')}</Text>
        </Pressable>

        <Text style={styles.title}>{t('stats.title')}</Text>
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
        ) : payload ? (
          <>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t('stats.summary')}</Text>
              <View style={styles.statGrid}>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{payload.summary.totalDeliveries}</Text>
                  <Text style={styles.statLabel}>{t('stats.totalDeliveries')}</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{formatPrice(payload.summary.totalEarned)}</Text>
                  <Text style={styles.statLabel}>{t('stats.totalEarned')}</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{payload.summary.averageRating.toFixed(1)}</Text>
                  <Text style={styles.statLabel}>{t('stats.averageRating')}</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>
                    {payload.summary.averageDeliveryMinutes ?? '—'}
                  </Text>
                  <Text style={styles.statLabel}>{t('stats.averageDeliveryMinutes')}</Text>
                </View>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t('stats.dailyOrders')}</Text>
              <LineChart
                width={chartWidth}
                height={220}
                data={{
                  labels: dailyLabels,
                  datasets: [{ data: deliverySeries }],
                }}
                chartConfig={chartConfig}
                bezier
                withInnerLines={false}
                fromZero
                style={styles.chart}
              />
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t('stats.dailyEarnings')}</Text>
              <BarChart
                width={chartWidth}
                height={240}
                data={{
                  labels: dailyLabels,
                  datasets: [{ data: earnedSeries }],
                }}
                chartConfig={chartConfig}
                yAxisLabel=""
                yAxisSuffix=""
                fromZero
                showValuesOnTopOfBars
                style={styles.chart}
              />
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t('stats.finance')}</Text>
              <Text style={styles.meta}>
                {t('stats.totalEarned')}: {formatPrice(payload.finance.totalEarned)}
              </Text>
              <Text style={styles.meta}>
                {t('stats.totalPlatformFee')}: {formatPrice(payload.finance.totalPlatformFee)}
              </Text>
              <Text style={styles.meta}>
                {t('stats.currentBalance')}: {formatPrice(payload.finance.currentBalance)}
              </Text>
              <Text style={styles.subTitle}>{t('stats.paymentHistory')}</Text>
              {payload.finance.paymentHistory.length ? (
                payload.finance.paymentHistory.map((item) => (
                  <View key={item.id} style={styles.historyRow}>
                    <View>
                      <Text style={styles.historyAmount}>{formatPrice(item.amount)}</Text>
                      <Text style={styles.meta}>{new Date(item.createdAt).toLocaleString()}</Text>
                    </View>
                    <Text style={styles.meta}>{t(`topupStatus.${item.status}`)}</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.meta}>{t('dashboard.pendingApproval')}</Text>
              )}
            </View>
          </>
        ) : null}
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
    gap: spacing.md,
  },
  sectionTitle: {
    color: palette.text,
    fontSize: 22,
    fontWeight: '800',
  },
  subTitle: {
    color: palette.text,
    fontSize: 16,
    fontWeight: '800',
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  statCard: {
    width: '47%',
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceMuted,
    gap: 4,
  },
  statValue: {
    color: palette.text,
    fontSize: 19,
    fontWeight: '900',
  },
  statLabel: {
    color: palette.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  chart: {
    borderRadius: radius.lg,
  },
  meta: {
    color: palette.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  historyAmount: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
});
