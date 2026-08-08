import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import MapView, { MapPressEvent, Marker, Region } from '../components/AdaptiveMap';

import { CategoryChip } from '../components/CategoryChip';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { PrimaryButton } from '../components/PrimaryButton';
import { TextField } from '../components/TextField';
import { palette, radius, spacing } from '../constants/theme';
import { useSellerApp } from '../context/AppContext';
import { pickImageFromLibrary } from '../lib/image-picker';
import { getValidationMessage, sellerRegisterSchema, sellerTopupSchema } from '../lib/validation';
import { ApiRequestError, sellerApi, catalogApi } from '../services/api';
import { RootStackParamList, SellerStatsSummary } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Dashboard'>;

// paymentMethods list is fetched dynamically from the catalog API

const formatPrice = (value: number) =>
  new Intl.NumberFormat('uz-UZ').format(value).replaceAll(',', ' ') + " so'm";

const starString = (value: number | null) => {
  if (value === null) {
    return '☆☆☆☆☆';
  }

  const filled = Math.max(0, Math.min(5, Math.round(value)));
  return `${'★'.repeat(filled)}${'☆'.repeat(5 - filled)}`;
};

export const DashboardScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const {
    session,
    categories,
    locale,
    notificationsEnabled,
    setLocale,
    setNotificationsEnabled,
    refreshSeller,
    updateProfile,
    submitTopup,
    logout,
  } = useSellerApp();
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [syncingOnline, setSyncingOnline] = useState(false);
  const [submittingTopup, setSubmittingTopup] = useState(false);
  const [shopName, setShopName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [addressText, setAddressText] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(false);
  const [coordinate, setCoordinate] = useState<{ latitude: number; longitude: number } | null>(null);
  const [region, setRegion] = useState<Region>({
    latitude: 41.3111,
    longitude: 69.2797,
    latitudeDelta: 0.08,
    longitudeDelta: 0.08,
  });
  const [receiptUrl, setReceiptUrl] = useState('');
  const [availablePaymentMethods, setAvailablePaymentMethods] = useState<string[]>(['Payme', 'Click']);
  const [paymentMethod, setPaymentMethod] = useState<string>('Payme');
  const [error, setError] = useState<string | null>(null);
  const [statsSummary, setStatsSummary] = useState<SellerStatsSummary | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        await refreshSeller();
        if (session?.token) {
          const summary = await sellerApi.getStatsSummary(locale, session.token).catch(() => null);
          if (summary) {
            setStatsSummary(summary);
          }
        }
        const rawMethods = await catalogApi.getPaymentMethods(locale).catch(() => ['Payme', 'Click']);
        const methods = Array.isArray(rawMethods) ? rawMethods : ['Payme', 'Click'];
        setAvailablePaymentMethods(methods);
        if (methods.length > 0) {
          setPaymentMethod(methods[0]);
        }
      } catch {
        setError(t('errors.NETWORK_ERROR'));
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, [locale, session?.token, t]);

  useEffect(() => {
    if (!session) {
      return;
    }

    setShopName(session.shop.name);
    setCategoryId(session.shop.categoryId);
    setAddressText(session.shop.addressText);
    setImageUrl(session.shop.imageUrl);
    setIsOnline(session.shop.isOnline);

    const hasCoords = typeof session.shop.latitude === 'number' && typeof session.shop.longitude === 'number';
    const lat = hasCoords ? session.shop.latitude : 41.3111;
    const lng = hasCoords ? session.shop.longitude : 69.2797;

    setCoordinate(hasCoords ? { latitude: lat, longitude: lng } : null);
    setRegion({
      latitude: lat,
      longitude: lng,
      latitudeDelta: 0.08,
      longitudeDelta: 0.08,
    });
  }, [session]);

  const selectedCategoryName = useMemo(
    () => categories.find((category) => category.id === categoryId)?.name ?? '',
    [categories, categoryId],
  );

  const handlePickImage = async (target: 'shop' | 'receipt') => {
    const result = await pickImageFromLibrary();

    if (result.canceled) {
      return;
    }

    const nextUri = result.assets[0]?.uri ?? '';
    if (!nextUri) {
      return;
    }

    if (target === 'shop') {
      setImageUrl(nextUri);
      return;
    }

    setReceiptUrl(nextUri);
  };

  const handleMapPress = (event: MapPressEvent) => {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    setCoordinate({ latitude, longitude });
    setError(null);
  };

  const handleSaveProfile = async () => {
    const validation = sellerRegisterSchema.safeParse({
      phone: session?.owner.phone ?? '',
      firstName: session?.owner.firstName ?? '',
      lastName: session?.owner.lastName ?? '',
      shopName,
      categoryId,
      addressText,
      latitude: coordinate?.latitude,
      longitude: coordinate?.longitude,
    });

    if (!validation.success) {
      const key = getValidationMessage(validation.error);
      setError(key ? t(key) : t('errors.VALIDATION_ERROR'));
      return;
    }

    try {
      setSavingProfile(true);
      await updateProfile({
        shopName,
        categoryId,
        addressText,
        latitude: validation.data.latitude,
        longitude: validation.data.longitude,
        imageUrl,
        isOnline,
      });
      Alert.alert(t('common.appName'), t('success.profileSaved'));
      setError(null);
    } catch (requestError) {
      if (requestError instanceof ApiRequestError) {
        setError(t(`errors.${requestError.code}`));
        return;
      }

      setError(t('errors.UNKNOWN_ERROR'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleOnline = async (nextIsOnline: boolean) => {
    setIsOnline(nextIsOnline);
    setError(null);

    const validation = sellerRegisterSchema.safeParse({
      phone: session?.owner.phone ?? '',
      firstName: session?.owner.firstName ?? '',
      lastName: session?.owner.lastName ?? '',
      shopName,
      categoryId,
      addressText,
      latitude: coordinate?.latitude,
      longitude: coordinate?.longitude,
    });

    if (!validation.success) {
      const key = getValidationMessage(validation.error);
      setError(key ? t(key) : t('errors.VALIDATION_ERROR'));
      setIsOnline(session?.shop.isOnline ?? false);
      return;
    }

    try {
      setSyncingOnline(true);
      await updateProfile({
        shopName,
        categoryId,
        addressText,
        latitude: validation.data.latitude,
        longitude: validation.data.longitude,
        imageUrl,
        isOnline: nextIsOnline,
      });
    } catch (requestError) {
      setIsOnline(session?.shop.isOnline ?? false);

      if (requestError instanceof ApiRequestError) {
        setError(t(`errors.${requestError.code}`));
        return;
      }

      setError(t('errors.UNKNOWN_ERROR'));
    } finally {
      setSyncingOnline(false);
    }
  };

  const handleSubmitTopup = async () => {
    const validation = sellerTopupSchema.safeParse({
      paymentMethod,
      receiptUrl,
    });

    if (!validation.success) {
      const key = getValidationMessage(validation.error);
      setError(key ? t(key) : t('errors.VALIDATION_ERROR'));
      return;
    }

    try {
      setSubmittingTopup(true);
      await submitTopup(validation.data);
      setReceiptUrl('');
      setError(null);
      Alert.alert(t('common.appName'), t('success.topupSent'));
    } catch (requestError) {
      if (requestError instanceof ApiRequestError) {
        setError(t(`errors.${requestError.code}`));
        return;
      }

      setError(t('errors.UNKNOWN_ERROR'));
    } finally {
      setSubmittingTopup(false);
    }
  };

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
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>{t('common.appName')}</Text>
            <Text style={styles.title}>{t('dashboard.title')}</Text>
            <Text style={styles.subtitle}>{t('dashboard.subtitle')}</Text>
          </View>
          <View style={styles.ownerBadge}>
            <Text style={styles.ownerInitial}>
              {session.owner.firstName.slice(0, 1)}
              {session.owner.lastName.slice(0, 1)}
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('dashboard.profileSection')}</Text>
          <Pressable onPress={() => void handlePickImage('shop')} style={styles.imageUpload}>
            {imageUrl ? (
              <Image source={{ uri: imageUrl }} style={styles.shopImage} />
            ) : (
              <Text style={styles.imagePlaceholder}>{t('dashboard.shopPhoto')}</Text>
            )}
          </Pressable>
          <TextField
            label={t('auth.shopName')}
            value={shopName}
            onChangeText={(value) => {
              setShopName(value);
              setError(null);
            }}
          />
          <View style={styles.section}>
            <Text style={styles.fieldLabel}>
              {t('auth.category')}
              {selectedCategoryName ? ` • ${selectedCategoryName}` : ''}
            </Text>
            <View style={styles.chips}>
              {categories.map((category) => (
                <CategoryChip
                  key={category.id}
                  label={category.name}
                  active={categoryId === category.id}
                  onPress={() => {
                    setCategoryId(category.id);
                    setError(null);
                  }}
                />
              ))}
            </View>
          </View>
          <TextField
            label={t('dashboard.phoneReadonly')}
            value={session.owner.phone}
            editable={false}
          />
          <View style={styles.toggleCard}>
            <Text style={styles.toggleTitle}>{isOnline ? t('dashboard.online') : t('dashboard.offline')}</Text>
            <Switch
              value={isOnline}
              onValueChange={(value) => void handleToggleOnline(value)}
              trackColor={{ false: palette.border, true: palette.primarySoft }}
              thumbColor={isOnline ? palette.primary : '#f4f4f5'}
              ios_backgroundColor={palette.border}
              disabled={syncingOnline || savingProfile}
            />
          </View>
          <MapView
            style={styles.map}
            region={region}
            onRegionChangeComplete={setRegion}
            onPress={handleMapPress}
          >
            {coordinate ? <Marker coordinate={coordinate} pinColor={palette.primary} /> : null}
          </MapView>
          <TextField
            label={t('auth.address')}
            value={addressText}
            onChangeText={(value) => {
              setAddressText(value);
              setError(null);
            }}
            multiline
            style={styles.multiline}
            error={error}
          />
          <PrimaryButton
            label={t('common.save')}
            onPress={() => void handleSaveProfile()}
            loading={savingProfile}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('dashboard.balanceSection')}</Text>
          <View style={styles.balanceGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>{t('dashboard.totalEarned')}</Text>
              <Text style={styles.statValue}>{formatPrice(session.balance.totalEarned)}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>{t('dashboard.balance')}</Text>
              <Text
                style={[
                  styles.statValue,
                  session.balance.balance < 0 ? styles.negativeBalance : styles.positiveBalance,
                ]}
              >
                {formatPrice(session.balance.balance)}
              </Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.fieldLabel}>{t('dashboard.topupMethod')}</Text>
            <View style={styles.chips}>
              {availablePaymentMethods.map((method) => (
                <CategoryChip
                  key={method}
                  label={method}
                  active={paymentMethod === method}
                  onPress={() => setPaymentMethod(method)}
                />
              ))}
              <CategoryChip
                label="Ro'yxatda yo'q"
                active={paymentMethod === 'Other'}
                onPress={() => setPaymentMethod('Other')}
              />
            </View>
          </View>

          <Pressable onPress={() => void handlePickImage('receipt')} style={styles.receiptButton}>
            <Text style={styles.receiptText}>
              {receiptUrl ? t('common.change') : t('common.upload')} {t('dashboard.receipt').toLowerCase()}
            </Text>
          </Pressable>

          <PrimaryButton
            label={t('dashboard.submitTopup')}
            onPress={() => void handleSubmitTopup()}
            loading={submittingTopup}
          />

          <View style={styles.section}>
            <Text style={styles.fieldLabel}>{t('dashboard.topupHistory')}</Text>
            <View style={styles.topups}>
              {session.topups.map((topup) => (
                <View key={topup.id} style={styles.topupRow}>
                  <View>
                    <Text style={styles.topupAmount}>{formatPrice(topup.amount)}</Text>
                    <Text style={styles.topupTime}>
                      {new Date(topup.createdAt).toLocaleString()}
                    </Text>
                  </View>
                  <Text style={styles.topupStatus}>{t(`topupStatus.${topup.status}`)}</Text>
                </View>
              ))}
              {!session.topups.length ? (
                <Text style={styles.topupTime}>{t('dashboard.pendingApproval')}</Text>
              ) : null}
            </View>
          </View>
        </View>

        {/* Duplicate navigation sections removed from Dashboard */}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('dashboard.settingsSection')}</Text>
          <View style={styles.section}>
            <Text style={styles.fieldLabel}>{t('dashboard.language')}</Text>
            <LanguageSwitcher value={locale} onChange={(language) => void setLocale(language)} />
          </View>
          <View style={styles.toggleRow}>
            <View style={styles.toggleMeta}>
              <Text style={styles.toggleTitle}>{t('dashboard.notificationSettings')}</Text>
              <Text style={styles.toggleDescription}>{t('dashboard.notificationsEnabled')}</Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={(value) => void setNotificationsEnabled(value)}
              trackColor={{ false: palette.border, true: palette.primarySoft }}
              thumbColor={notificationsEnabled ? palette.primary : '#f4f4f5'}
              ios_backgroundColor={palette.border}
            />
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
    alignItems: 'flex-start',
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
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
    marginTop: spacing.xs,
  },
  subtitle: {
    color: palette.textMuted,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 6,
    maxWidth: 280,
  },
  ownerBadge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: palette.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ownerInitial: {
    color: palette.primaryDark,
    fontSize: 18,
    fontWeight: '800',
  },
  card: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    gap: spacing.md,
    shadowColor: palette.shadow,
    shadowOpacity: 0.14,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 4,
  },
  sectionTitle: {
    color: palette.text,
    fontSize: 22,
    fontWeight: '800',
  },
  cardDescription: {
    color: palette.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  statsWidgetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  statsWidgetCard: {
    width: '47%',
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceMuted,
    gap: 6,
  },
  statsWidgetValue: {
    color: palette.primaryDark,
    fontSize: 22,
    fontWeight: '900',
  },
  statsWidgetStars: {
    color: '#F59E0B',
    fontSize: 18,
    letterSpacing: 2,
  },
  statsWidgetLabel: {
    color: palette.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  imageUpload: {
    height: 180,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceMuted,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopImage: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    color: palette.primaryDark,
    fontWeight: '700',
  },
  fieldLabel: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '600',
  },
  section: {
    gap: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  toggleCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceMuted,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toggleTitle: {
    color: palette.text,
    fontSize: 17,
    fontWeight: '800',
  },
  map: {
    height: 240,
    borderRadius: radius.lg,
  },
  multiline: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  balanceGrid: {
    gap: spacing.md,
  },
  statCard: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceMuted,
    gap: 6,
  },
  statLabel: {
    color: palette.textMuted,
    fontSize: 14,
    fontWeight: '700',
  },
  statValue: {
    fontSize: 30,
    lineHeight: 34,
    fontWeight: '800',
  },
  positiveBalance: {
    color: palette.primaryDark,
  },
  negativeBalance: {
    color: palette.danger,
  },
  receiptButton: {
    minHeight: 52,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptText: {
    color: palette.primaryDark,
    fontSize: 15,
    fontWeight: '700',
  },
  topups: {
    gap: spacing.sm,
  },
  topupRow: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceMuted,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  topupAmount: {
    color: palette.text,
    fontSize: 16,
    fontWeight: '800',
  },
  topupTime: {
    color: palette.textMuted,
    fontSize: 13,
    marginTop: 4,
  },
  topupStatus: {
    color: palette.primaryDark,
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'right',
  },
  toggleRow: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceMuted,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  toggleMeta: {
    flex: 1,
    gap: 4,
  },
  toggleDescription: {
    color: palette.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
});
