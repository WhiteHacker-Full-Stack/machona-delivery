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
import { SafeAreaView } from 'react-native-safe-area-context';
import { BarChart, LineChart } from 'react-native-chart-kit';
import { useTranslation } from 'react-i18next';

import { PrimaryButton } from '../components/PrimaryButton';
import { TextField } from '../components/TextField';
import { palette, radius, spacing } from '../constants/theme';
import { useSellerApp } from '../context/AppContext';
import { ApiRequestError, sellerApi } from '../services/api';
import { RootStackParamList, SellerStatsRange, SellerStatsReport } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Stats'>;

const ranges: SellerStatsRange[] = ['today', 'week', 'month', 'year', 'custom'];

const formatPrice = (value: number) =>
  new Intl.NumberFormat('uz-UZ').format(value).replaceAll(',', ' ') + " so'm";

const chartConfig = {
  backgroundGradientFrom: palette.surface,
  backgroundGradientTo: palette.surface,
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(22, 163, 74, ${opacity})`,
  labelColor: (opacity = 1) => `rgba(5, 46, 22, ${opacity})`,
  propsForDots: {
    r: '4',
    strokeWidth: '2',
    stroke: palette.primary,
  },
  propsForBackgroundLines: {
    stroke: palette.border,
  },
  fillShadowGradientFrom: palette.primary,
  fillShadowGradientTo: palette.accent,
  fillShadowGradientFromOpacity: 0.24,
  fillShadowGradientToOpacity: 0.04,
  barPercentage: 0.6,
};

const chartWidth = Dimensions.get('window').width - spacing.xl * 2 - spacing.lg * 2;

const starString = (value: number | null) => {
  if (value === null) {
    return '☆☆☆☆☆';
  }

  const filled = Math.max(0, Math.min(5, Math.round(value)));
  return `${'★'.repeat(filled)}${'☆'.repeat(5 - filled)}`;
};

export const StatsScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const { session, locale } = useSellerApp();
  const [range, setRange] = useState<SellerStatsRange>('today');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<SellerStatsReport | null>(null);

  const loadReport = async (nextRange = range, nextFrom = from, nextTo = to) => {
    if (!session) {
      return;
    }

    try {
      setLoading(true);
      const response = await sellerApi.getStatsReport(
        {
          range: nextRange,
          from: nextRange === 'custom' ? nextFrom : undefined,
          to: nextRange === 'custom' ? nextTo : undefined,
        },
        locale,
        session.token,
      );
      setReport(response);
      setError(null);
    } catch (requestError) {
      if (requestError instanceof ApiRequestError) {
        setError(t(`errors.${requestError.code}`));
        return;
      }

      setError(t('errors.UNKNOWN_ERROR'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReport('today');
  }, [locale, session?.token]);

  const lineData = useMemo(() => {
    const labels = report?.salesChart.line.map((point) => point.label) ?? [];
    const values = report?.salesChart.line.map((point) => point.total) ?? [];
    return {
      labels: labels.length ? labels : [t('stats.emptyChart')],
      datasets: [
        {
          data: values.length ? values : [0],
        },
      ],
    };
  }, [report, t]);

  const barData = useMemo(() => {
    const sliced = report?.salesChart.bars.slice(0, 5) ?? [];
    return {
      labels: sliced.length ? sliced.map((point) => point.label.slice(0, 8)) : [t('stats.emptyChart')],
      datasets: [
        {
          data: sliced.length ? sliced.map((point) => point.total) : [0],
        },
      ],
    };
  }, [report, t]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backPill}>
            <Text style={styles.backText}>{t('common.back')}</Text>
          </Pressable>
        </View>

        <Text style={styles.title}>{t('stats.title')}</Text>
        <Text style={styles.subtitle}>{t('stats.subtitle')}</Text>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('stats.timeFilter')}</Text>
          <View style={styles.filterRow}>
            {ranges.map((item) => (
              <Pressable
                key={item}
                onPress={() => setRange(item)}
                style={[styles.filterChip, range === item ? styles.filterChipActive : null]}
              >
                <Text
                  style={[
                    styles.filterText,
                    range === item ? styles.filterTextActive : null,
                  ]}
                >
                  {t(`stats.ranges.${item}`)}
                </Text>
              </Pressable>
            ))}
          </View>

          {range === 'custom' ? (
            <>
              <TextField
                label={t('stats.fromDate')}
                placeholder="2026-01-01"
                value={from}
                onChangeText={setFrom}
              />
              <TextField
                label={t('stats.toDate')}
                placeholder="2026-01-31"
                value={to}
                onChangeText={setTo}
              />
            </>
          ) : null}

          <PrimaryButton
            label={t('stats.applyFilter')}
            onPress={() => void loadReport(range, from, to)}
            loading={loading}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>

        {loading && !report ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color={palette.primary} />
          </View>
        ) : null}

        {report ? (
          <>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t('stats.salesLineChart')}</Text>
              <LineChart
                data={lineData}
                width={chartWidth}
                height={240}
                chartConfig={chartConfig}
                bezier
                style={styles.chart}
                withInnerLines
                withOuterLines={false}
              />
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t('stats.categoryBarChart')}</Text>
              <BarChart
                data={barData}
                width={chartWidth}
                height={260}
                chartConfig={chartConfig}
                style={styles.chart}
                fromZero
                showValuesOnTopOfBars
                yAxisLabel=""
                yAxisSuffix=""
              />
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t('stats.orderStats')}</Text>
              <View style={styles.statsGrid}>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{report.orders.total}</Text>
                  <Text style={styles.statLabel}>{t('stats.totalOrders')}</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{report.orders.successful}</Text>
                  <Text style={styles.statLabel}>{t('stats.successfulOrders')}</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{report.orders.cancelled}</Text>
                  <Text style={styles.statLabel}>{t('stats.cancelledOrders')}</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{report.orders.rejected}</Text>
                  <Text style={styles.statLabel}>{t('stats.rejectedOrders')}</Text>
                </View>
              </View>
              <Text style={styles.meta}>
                {t('stats.averageFulfillment')}:{' '}
                {report.orders.averageFulfillmentMinutes !== null
                  ? `${report.orders.averageFulfillmentMinutes} min`
                  : '—'}
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t('stats.productStats')}</Text>
              <Text style={styles.subsectionTitle}>{t('stats.topProducts')}</Text>
              {report.products.top.length ? (
                report.products.top.map((item, index) => (
                  <View key={item.productId} style={styles.listRow}>
                    <Text style={styles.listTitle}>
                      {index + 1}. {item.name}
                    </Text>
                    <Text style={styles.listValue}>{item.quantity}</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.meta}>{t('stats.noProductStats')}</Text>
              )}
              <Text style={styles.subsectionTitle}>{t('stats.lowProducts')}</Text>
              {report.products.low.length ? (
                report.products.low.map((item) => (
                  <View key={`low-${item.productId}`} style={styles.listRow}>
                    <Text style={styles.listTitle}>{item.name}</Text>
                    <Text style={styles.listValue}>{item.quantity}</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.meta}>{t('stats.noProductStats')}</Text>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t('stats.financeTitle')}</Text>
              <View style={styles.financeRow}>
                <Text style={styles.meta}>{t('stats.totalEarned')}</Text>
                <Text style={styles.financeValue}>{formatPrice(report.finance.totalEarned)}</Text>
              </View>
              <View style={styles.financeRow}>
                <Text style={styles.meta}>{t('stats.platformFeePaid')}</Text>
                <Text style={styles.financeValue}>{formatPrice(report.finance.platformFeePaid)}</Text>
              </View>
              <View style={styles.financeRow}>
                <Text style={styles.meta}>{t('stats.currentBalance')}</Text>
                <Text
                  style={[
                    styles.financeValue,
                    report.finance.currentBalance < 0 ? styles.negativeValue : null,
                  ]}
                >
                  {formatPrice(report.finance.currentBalance)}
                </Text>
              </View>

              <Text style={styles.subsectionTitle}>{t('stats.paymentHistory')}</Text>
              {report.finance.paymentHistory.length ? (
                report.finance.paymentHistory.map((item) => (
                  <View key={item.id} style={styles.paymentCard}>
                    <View>
                      <Text style={styles.listTitle}>{formatPrice(item.amount)}</Text>
                      <Text style={styles.meta}>{new Date(item.createdAt).toLocaleString()}</Text>
                    </View>
                    <View style={styles.paymentMeta}>
                      <Text style={styles.meta}>{item.status}</Text>
                      <Text style={styles.receiptText}>{item.receiptUrl}</Text>
                    </View>
                  </View>
                ))
              ) : (
                <Text style={styles.meta}>{t('stats.noPayments')}</Text>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t('stats.ratingTitle')}</Text>
              <Text style={styles.ratingStars}>{starString(report.rating.average)}</Text>
              <Text style={styles.meta}>
                {t('stats.averageRating')}: {report.rating.average ?? '—'}
              </Text>
              <LineChart
                data={{
                  labels: report.rating.trend.length
                    ? report.rating.trend.map((point) => point.label)
                    : [t('stats.emptyChart')],
                  datasets: [
                    {
                      data: report.rating.trend.length
                        ? report.rating.trend.map((point) => point.average)
                        : [0],
                    },
                  ],
                }}
                width={chartWidth}
                height={220}
                chartConfig={chartConfig}
                bezier
                style={styles.chart}
                fromZero
              />
              <Text style={styles.subsectionTitle}>{t('stats.customerComments')}</Text>
              {report.rating.comments.length ? (
                report.rating.comments.map((comment) => (
                  <View key={`${comment.orderId}-${comment.createdAt}`} style={styles.commentCard}>
                    <Text style={styles.listTitle}>{comment.customerName}</Text>
                    <Text style={styles.meta}>
                      {comment.rating ?? '—'} ★ • {new Date(comment.createdAt).toLocaleDateString()}
                    </Text>
                    <Text style={styles.commentText}>{comment.comment ?? ''}</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.meta}>{t('stats.noComments')}</Text>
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
  centered: {
    minHeight: 180,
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
  subsectionTitle: {
    color: palette.text,
    fontSize: 17,
    fontWeight: '800',
    marginTop: spacing.sm,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceMuted,
  },
  filterChipActive: {
    backgroundColor: palette.primary,
    borderColor: palette.primary,
  },
  filterText: {
    color: palette.primaryDark,
    fontSize: 13,
    fontWeight: '700',
  },
  filterTextActive: {
    color: palette.surface,
  },
  error: {
    color: palette.danger,
    fontSize: 13,
  },
  chart: {
    borderRadius: radius.lg,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  statItem: {
    width: '47%',
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceMuted,
    gap: 4,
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
  meta: {
    color: palette.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  financeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  financeValue: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '800',
  },
  negativeValue: {
    color: palette.danger,
  },
  listRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  listTitle: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
  listValue: {
    color: palette.primaryDark,
    fontSize: 15,
    fontWeight: '800',
  },
  paymentCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceMuted,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  paymentMeta: {
    alignItems: 'flex-end',
    gap: 4,
  },
  receiptText: {
    color: palette.primaryDark,
    fontSize: 12,
    maxWidth: 120,
  },
  ratingStars: {
    color: '#F59E0B',
    fontSize: 26,
    letterSpacing: 2,
  },
  commentCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceMuted,
    gap: 4,
  },
  commentText: {
    color: palette.text,
    fontSize: 14,
    lineHeight: 20,
  },
});
