import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { PrimaryButton } from '../components/PrimaryButton';
import { TextField } from '../components/TextField';
import { palette, radius, spacing } from '../constants/theme';
import { useCourierApp } from '../context/AppContext';
import { pickImageFromLibrary } from '../lib/image-picker';
import { courierRegisterSchema, courierTopupSchema, getValidationMessage } from '../lib/validation';
import { ApiRequestError } from '../services/api';
import { RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Dashboard'>;

const paymentMethods = ['Payme', 'Click'] as const;

const formatPrice = (value: number) =>
  new Intl.NumberFormat('uz-UZ').format(value).replaceAll(',', ' ') + " so'm";

const starString = (value: number) => {
  const filled = Math.max(0, Math.min(5, Math.round(value)));
  return `${'★'.repeat(filled)}${'☆'.repeat(5 - filled)}`;
};

export const DashboardScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const {
    session,
    locale,
    isBootstrapping,
    savingProfile,
    submittingTopup,
    ordersLoading,
    locationSyncing,
    backgroundTrackingEnabled,
    locationError,
    activeOrder,
    setLocale,
    refreshCourier,
    refreshOrders,
    refreshMap,
    updateProfile,
    setOnlineStatus,
    submitTopup,
    logout,
  } = useCourierApp();
  const [loading, setLoading] = useState(true);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [topupAmount, setTopupAmount] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<(typeof paymentMethods)[number]>('Payme');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        await Promise.all([refreshCourier(), refreshOrders(), refreshMap()]);
      } catch {
        setError(t('errors.NETWORK_ERROR'));
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, [locale, t]);

  useEffect(() => {
    if (!session) {
      return;
    }

    setFirstName(session.courier.firstName);
    setLastName(session.courier.lastName);
  }, [session]);

  const handleSaveProfile = async () => {
    const validation = courierRegisterSchema.safeParse({
      phone: session?.courier.phone ?? '',
      firstName,
      lastName,
    });

    if (!validation.success) {
      const key = getValidationMessage(validation.error);
      setError(key ? t(key) : t('errors.VALIDATION_ERROR'));
      return;
    }

    try {
      setError(null);
      await updateProfile({
        firstName: validation.data.firstName,
        lastName: validation.data.lastName,
      });
      Alert.alert(t('common.appName'), t('success.profileSaved'));
    } catch (requestError) {
      if (requestError instanceof ApiRequestError) {
        setError(t(`errors.${requestError.code}`));
        return;
      }

      setError(t('errors.UNKNOWN_ERROR'));
    }
  };

  const handlePickReceipt = async () => {
    const result = await pickImageFromLibrary();

    if (result.canceled) {
      return;
    }

    const nextUri = result.assets[0]?.uri ?? '';
    if (nextUri) {
      setReceiptUrl(nextUri);
      setError(null);
    }
  };

  const handleSubmitTopup = async () => {
    const validation = courierTopupSchema.safeParse({
      amount: topupAmount,
      receiptUrl,
    });

    if (!validation.success) {
      const key = getValidationMessage(validation.error);
      setError(key ? t(key) : t('errors.VALIDATION_ERROR'));
      return;
    }

    try {
      setError(null);
      await submitTopup(validation.data);
      setTopupAmount('');
      setReceiptUrl('');
      setPaymentMethod('Payme');
      Alert.alert(t('common.appName'), t('success.topupSent'));
    } catch (requestError) {
      if (requestError instanceof ApiRequestError) {
        setError(t(`errors.${requestError.code}`));
        return;
      }

      setError(t('errors.UNKNOWN_ERROR'));
    }
  };

  const handleToggleOnline = async () => {
    if (!session) {
      return;
    }

    try {
      setError(null);
      await setOnlineStatus(!session.courier.isOnline);
    } catch (requestError) {
      if (requestError instanceof ApiRequestError) {
        setError(t(`errors.${requestError.code}`));
        return;
      }

      setError(t('errors.UNKNOWN_ERROR'));
    }
  };

  if (!session || loading || isBootstrapping) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const { courier, balance, topups, limitState, location } = session;
  const onlineDisabled = courier.isBlocked;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>{t('common.appName')}</Text>
            <Text style={styles.title}>{courier.firstName} {courier.lastName}</Text>
            <Text style={styles.subtitle}>{courier.phone}</Text>
          </View>
          <View style={styles.ratingBadge}>
            <Text style={styles.ratingStars}>{starString(courier.rating)}</Text>
            <Text style={styles.ratingMeta}>{courier.rating.toFixed(1)}</Text>
          </View>
        </View>

        {limitState.isBlocked ? (
          <View style={[styles.banner, styles.blockedBanner]}>
            <Text style={styles.bannerTitle}>{t('dashboard.blockedTitle')}</Text>
            <Text style={styles.bannerText}>{t('dashboard.blockedText')}</Text>
          </View>
        ) : null}

        {!limitState.isBlocked && limitState.isWarning ? (
          <View style={[styles.banner, styles.warningBanner]}>
            <Text style={styles.bannerTitle}>{t('dashboard.warningTitle')}</Text>
            <Text style={styles.bannerText}>{t('dashboard.warningText')}</Text>
          </View>
        ) : null}

        {locationError ? (
          <View style={[styles.banner, styles.neutralBanner]}>
            <Text style={styles.bannerText}>{t(`errors.${locationError}`)}</Text>
          </View>
        ) : null}

        {courier.isOnline ? (
          <View style={[styles.banner, backgroundTrackingEnabled ? styles.activeBanner : styles.warningBanner]}>
            <Text style={styles.bannerTitle}>{t('map.backgroundTitle')}</Text>
            <Text style={styles.bannerText}>
              {backgroundTrackingEnabled ? t('map.backgroundActive') : t('map.backgroundWaiting')}
            </Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('dashboard.statusSection')}</Text>
          <Pressable
            onPress={() => void handleToggleOnline()}
            disabled={onlineDisabled}
            style={[
              styles.onlineOrb,
              courier.isOnline ? styles.onlineOrbActive : styles.onlineOrbIdle,
              onlineDisabled ? styles.onlineOrbDisabled : null,
            ]}
          >
            <Text style={styles.onlineOrbState}>
              {courier.isOnline ? t('dashboard.online') : t('dashboard.offline')}
            </Text>
            <Text style={styles.onlineOrbTitle}>
              {courier.isOnline ? t('dashboard.onlineDescription') : t('dashboard.offlineDescription')}
            </Text>
            <Text style={styles.onlineOrbMeta}>
              {courier.isOnline
                ? locationSyncing
                  ? t('dashboard.gpsSyncing')
                  : t('dashboard.gpsWaiting')
                : t('dashboard.ordersPaused')}
            </Text>
          </Pressable>
          <View style={styles.statRow}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{courier.totalDeliveries}</Text>
              <Text style={styles.statLabel}>{t('dashboard.totalDeliveries')}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{courier.rating.toFixed(1)}</Text>
              <Text style={styles.statLabel}>{t('dashboard.averageRating')}</Text>
            </View>
          </View>
          <Text style={styles.locationMeta}>
            {location
              ? t('dashboard.lastLocation', {
                  updatedAt: new Date(location.updatedAt).toLocaleTimeString(),
                })
              : t('dashboard.noLocation')}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('dashboard.ordersSection')}</Text>
          {activeOrder ? (
            <>
              <Text style={styles.activeOrderTitle}>{activeOrder.shop.name}</Text>
              <Text style={styles.locationMeta}>{t(`orders.stage.${activeOrder.stage}`)}</Text>
              <Text style={styles.locationMeta}>{activeOrder.deliveryAddress.addressText}</Text>
              <PrimaryButton
                label={t('dashboard.openActiveOrder')}
                onPress={() => navigation.navigate('ActiveOrder')}
              />
            </>
          ) : (
            <Text style={styles.locationMeta}>
              {ordersLoading ? t('orders.loading') : t('orders.noActiveOrder')}
            </Text>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('dashboard.mapSection')}</Text>
          <Text style={styles.locationMeta}>{t('dashboard.mapHint')}</Text>
          <PrimaryButton
            label={t('dashboard.openMap')}
            onPress={() => navigation.navigate('Map')}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('dashboard.analyticsSection')}</Text>
          <Text style={styles.locationMeta}>{t('dashboard.analyticsHint')}</Text>
          <View style={styles.analyticsActions}>
            <PrimaryButton
              label={t('dashboard.openHistory')}
              onPress={() => navigation.navigate('History')}
            />
            <PrimaryButton
              label={t('dashboard.openStats')}
              onPress={() => navigation.navigate('Stats')}
              variant="ghost"
            />
            <PrimaryButton
              label={t('dashboard.openBalanceHistory')}
              onPress={() => navigation.navigate('BalanceHistory')}
              variant="ghost"
            />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('dashboard.profileSection')}</Text>
          <TextField
            label={t('auth.firstName')}
            value={firstName}
            onChangeText={(value) => {
              setFirstName(value);
              setError(null);
            }}
          />
          <TextField
            label={t('auth.lastName')}
            value={lastName}
            onChangeText={(value) => {
              setLastName(value);
              setError(null);
            }}
          />
          <TextField
            label={t('auth.phone')}
            value={courier.phone}
            editable={false}
          />
          <PrimaryButton
            label={t('common.save')}
            onPress={() => void handleSaveProfile()}
            loading={savingProfile}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('dashboard.balanceSection')}</Text>
          <View style={styles.statRow}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{formatPrice(balance.totalEarned)}</Text>
              <Text style={styles.statLabel}>{t('dashboard.totalEarned')}</Text>
            </View>
            <View style={styles.statCard}>
              <Text
                style={[
                  styles.statValue,
                  balance.balance < 0 ? styles.negativeBalance : styles.positiveBalance,
                ]}
              >
                {formatPrice(balance.balance)}
              </Text>
              <Text style={styles.statLabel}>{t('dashboard.balance')}</Text>
            </View>
          </View>

          <TextField
            label={t('dashboard.topupAmount')}
            placeholder={t('placeholders.amount')}
            keyboardType="numeric"
            value={topupAmount}
            onChangeText={(value) => {
              setTopupAmount(value.replace(/[^\d]/g, ''));
              setError(null);
            }}
          />

          <View style={styles.methodRow}>
            {paymentMethods.map((method) => {
              const active = paymentMethod === method;
              return (
                <Pressable
                  key={method}
                  onPress={() => setPaymentMethod(method)}
                  style={[styles.methodChip, active ? styles.methodChipActive : null]}
                >
                  <Text style={[styles.methodChipText, active ? styles.methodChipTextActive : null]}>
                    {method}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable onPress={() => void handlePickReceipt()} style={styles.receiptButton}>
            <Text style={styles.receiptText}>
              {receiptUrl ? t('common.change') : t('common.upload')} {t('dashboard.receipt').toLowerCase()}
            </Text>
          </Pressable>

          <PrimaryButton
            label={t('dashboard.submitTopup')}
            onPress={() => void handleSubmitTopup()}
            loading={submittingTopup}
          />

          <View style={styles.historyBlock}>
            <Text style={styles.subsectionTitle}>{t('dashboard.topupHistory')}</Text>
            {topups.length ? (
              topups.map((topup) => (
                <View key={topup.id} style={styles.topupRow}>
                  <View>
                    <Text style={styles.topupAmount}>{formatPrice(topup.amount)}</Text>
                    <Text style={styles.topupTime}>{new Date(topup.createdAt).toLocaleString()}</Text>
                  </View>
                  <Text style={styles.topupStatus}>{t(`topupStatus.${topup.status}`)}</Text>
                </View>
              ))
            ) : (
              <Text style={styles.locationMeta}>{t('dashboard.pendingApproval')}</Text>
            )}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('dashboard.settingsSection')}</Text>
          <View style={styles.section}>
            <Text style={styles.fieldLabel}>{t('dashboard.language')}</Text>
            <LanguageSwitcher value={locale} onChange={(language) => void setLocale(language)} />
          </View>
          <PrimaryButton label={t('common.logout')} onPress={() => void logout()} variant="ghost" />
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.lg,
  },
  brand: {
    color: palette.primary,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 2,
  },
  title: {
    color: palette.text,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
  },
  subtitle: {
    color: palette.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  ratingBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingStars: {
    color: '#F59E0B',
    fontSize: 18,
    fontWeight: '800',
  },
  ratingMeta: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '700',
  },
  banner: {
    padding: spacing.md,
    borderRadius: radius.lg,
    gap: 4,
  },
  blockedBanner: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: palette.primary,
  },
  warningBanner: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  activeBanner: {
    backgroundColor: palette.primarySoft,
    borderWidth: 1,
    borderColor: palette.border,
  },
  neutralBanner: {
    backgroundColor: palette.surfaceMuted,
    borderWidth: 1,
    borderColor: palette.border,
  },
  bannerTitle: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '800',
  },
  bannerText: {
    color: palette.text,
    fontSize: 14,
    lineHeight: 20,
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
    fontSize: 16,
    fontWeight: '800',
  },
  activeOrderTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '800',
  },
  onlineOrb: {
    minHeight: 260,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  onlineOrbActive: {
    backgroundColor: '#DCFCE7',
    borderWidth: 2,
    borderColor: '#22C55E',
  },
  onlineOrbIdle: {
    backgroundColor: '#F3F4F6',
    borderWidth: 2,
    borderColor: '#D1D5DB',
  },
  onlineOrbDisabled: {
    opacity: 0.55,
  },
  onlineOrbState: {
    color: palette.text,
    fontSize: 32,
    fontWeight: '900',
  },
  onlineOrbTitle: {
    color: palette.text,
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
  },
  onlineOrbMeta: {
    color: palette.textMuted,
    fontSize: 14,
    textAlign: 'center',
  },
  statRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  statCard: {
    flex: 1,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceMuted,
    gap: 6,
  },
  statValue: {
    color: palette.text,
    fontSize: 22,
    fontWeight: '900',
  },
  statLabel: {
    color: palette.textMuted,
    fontSize: 13,
  },
  locationMeta: {
    color: palette.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  section: {
    gap: spacing.sm,
  },
  fieldLabel: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  error: {
    color: palette.danger,
    fontSize: 13,
  },
  negativeBalance: {
    color: palette.danger,
  },
  positiveBalance: {
    color: palette.success,
  },
  methodRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  methodChip: {
    flex: 1,
    minHeight: 46,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.surfaceMuted,
  },
  methodChipActive: {
    backgroundColor: palette.primary,
    borderColor: palette.primary,
  },
  methodChipText: {
    color: palette.primaryDark,
    fontWeight: '700',
  },
  methodChipTextActive: {
    color: palette.surface,
  },
  receiptButton: {
    minHeight: 52,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: palette.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.surfaceMuted,
  },
  receiptText: {
    color: palette.primary,
    fontSize: 15,
    fontWeight: '700',
  },
  historyBlock: {
    gap: spacing.sm,
  },
  analyticsActions: {
    gap: spacing.sm,
  },
  topupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceMuted,
  },
  topupAmount: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '800',
  },
  topupTime: {
    color: palette.textMuted,
    fontSize: 13,
    marginTop: 2,
  },
  topupStatus: {
    color: palette.primary,
    fontSize: 13,
    fontWeight: '800',
  },
});
