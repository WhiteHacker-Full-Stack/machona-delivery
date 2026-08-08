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
import { CourierBalanceHistoryResponse, CourierReportRange, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'BalanceHistory'>;

const ranges: CourierReportRange[] = ['today', 'week', 'month'];

const formatPrice = (value: number) =>
  `${value > 0 ? '+' : ''}${new Intl.NumberFormat('uz-UZ').format(value).replaceAll(',', ' ')} so'm`;

export const BalanceHistoryScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const { session, locale } = useCourierApp();
  const [range, setRange] = useState<CourierReportRange>('week');
  const [loading, setLoading] = useState(true);
  const [payload, setPayload] = useState<CourierBalanceHistoryResponse | null>(null);

  useEffect(() => {
    if (!session) {
      return;
    }

    const load = async () => {
      try {
        setLoading(true);
        const response = await courierApi.getBalanceHistory(range, locale, session.token);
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

        <Text style={styles.title}>{t('balanceHistory.title')}</Text>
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

        {payload ? (
          <View style={styles.balanceCard}>
            <Text style={styles.balanceLabel}>{t('balanceHistory.currentBalance')}</Text>
            <Text style={styles.balanceValue}>{formatPrice(payload.currentBalance)}</Text>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color={palette.primary} />
          </View>
        ) : payload?.operations.length ? (
          payload.operations.map((item) => (
            <View key={item.id} style={styles.card}>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.meta}>{new Date(item.dateTime).toLocaleString()}</Text>
              <Text style={styles.meta}>
                {t('balanceHistory.type')}: {t(`balanceHistory.typeValue.${item.type}`)}
              </Text>
              <Text style={[styles.amount, item.amount > 0 ? styles.positive : styles.negative]}>
                {formatPrice(item.amount)}
              </Text>
              <Text style={styles.meta}>
                {t('balanceHistory.status')}: {item.status === 'confirmed' ? t('topupStatus.confirmed') : t(`topupStatus.${item.status}`)}
              </Text>
            </View>
          ))
        ) : (
          <View style={styles.card}>
            <Text style={styles.meta}>{t('balanceHistory.empty')}</Text>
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
  balanceCard: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: palette.primary,
    gap: 6,
  },
  balanceLabel: {
    color: palette.primarySoft,
    fontSize: 14,
    fontWeight: '700',
  },
  balanceValue: {
    color: palette.surface,
    fontSize: 28,
    fontWeight: '900',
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
    fontWeight: '800',
  },
  meta: {
    color: palette.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  amount: {
    fontSize: 18,
    fontWeight: '900',
  },
  positive: {
    color: palette.success,
  },
  negative: {
    color: palette.danger,
  },
});
