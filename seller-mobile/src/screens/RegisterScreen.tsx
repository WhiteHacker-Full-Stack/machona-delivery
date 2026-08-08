import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MapView, { MapPressEvent, Marker, Region } from '../components/AdaptiveMap';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { CategoryChip } from '../components/CategoryChip';
import { PrimaryButton } from '../components/PrimaryButton';
import { TextField } from '../components/TextField';
import { palette, radius, spacing } from '../constants/theme';
import { useSellerApp } from '../context/AppContext';
import { getCurrentPositionAsync, requestForegroundPermissionsAsync } from '../lib/location';
import { ApiRequestError } from '../services/api';
import {
  formatPhoneInput,
  getValidationMessage,
  normalizePhone,
  sellerRegisterSchema,
} from '../lib/validation';
import { RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Register'>;

const regionsList = [
  'Toshkent sh.',
  'Toshkent viloyati',
  'Samarqand',
  'Buxoro',
  'Andijon',
  'Farg\'ona',
  'Namangan',
  'Xorazm',
  'Qoraqalpog\'iston respublikasi',
  'Navoiy',
  'Qashqadaryo',
  'Surxondaryo',
  'Jizzax',
  'Sirdaryo',
];

const regionCoordinates: Record<string, { latitude: number; longitude: number }> = {
  'Toshkent sh.': { latitude: 41.3111, longitude: 69.2797 },
  'Toshkent viloyati': { latitude: 41.2500, longitude: 69.7500 },
  'Samarqand': { latitude: 39.6542, longitude: 66.9597 },
  'Buxoro': { latitude: 39.7747, longitude: 64.4286 },
  'Andijon': { latitude: 40.7821, longitude: 72.3442 },
  'Farg\'ona': { latitude: 40.3842, longitude: 71.7842 },
  'Namangan': { latitude: 41.0000, longitude: 71.6667 },
  'Xorazm': { latitude: 41.3500, longitude: 60.6000 },
  'Qoraqalpog\'iston respublikasi': { latitude: 42.4602, longitude: 59.6121 },
  'Navoiy': { latitude: 40.0844, longitude: 65.3792 },
  'Qashqadaryo': { latitude: 38.8617, longitude: 65.7847 },
  'Surxondaryo': { latitude: 37.2242, longitude: 67.2783 },
  'Jizzax': { latitude: 40.1167, longitude: 67.8333 },
  'Sirdaryo': { latitude: 40.4897, longitude: 68.7847 },
};

const defaultRegion: Region = {
  latitude: 41.3111,
  longitude: 69.2797,
  latitudeDelta: 0.08,
  longitudeDelta: 0.08,
};

const defaultCoordinate = {
  latitude: defaultRegion.latitude,
  longitude: defaultRegion.longitude,
};

export const RegisterScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const { categories, register, authLoading } = useSellerApp();
  const [phone, setPhone] = useState('+998 ');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [shopName, setShopName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [addressText, setAddressText] = useState('');
  const [coordinate, setCoordinate] = useState<{ latitude: number; longitude: number } | null>(
    defaultCoordinate,
  );
  const [region, setRegion] = useState<Region>(defaultRegion);
  const [error, setError] = useState<string | null>(null);
  const [isLocationConfirmed, setIsLocationConfirmed] = useState(false);
  const [selectedRegion, setSelectedRegion] = useState('Toshkent sh.');

  useEffect(() => {
    const loadLocation = async () => {
      try {
        const permission = await requestForegroundPermissionsAsync();
        if (permission.status !== 'granted') {
          setCoordinate(defaultCoordinate);
          setError(t('errors.LOCATION_PERMISSION_DENIED'));
          return;
        }

        const currentPosition = await getCurrentPositionAsync();
        const nextRegion = {
          latitude: currentPosition.coords.latitude,
          longitude: currentPosition.coords.longitude,
          latitudeDelta: 0.04,
          longitudeDelta: 0.04,
        };

        setRegion(nextRegion);
        setCoordinate({
          latitude: nextRegion.latitude,
          longitude: nextRegion.longitude,
        });
        setError(null);
      } catch {
        setRegion(defaultRegion);
        setCoordinate(defaultCoordinate);
        setError(t('errors.LOCATION_PERMISSION_DENIED'));
      }
    };

    void loadLocation();
  }, [t]);

  const handleMapPress = (event: MapPressEvent) => {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    setCoordinate({ latitude, longitude });
    setRegion((prev) => ({
      ...prev,
      latitude,
      longitude,
    }));
    setIsLocationConfirmed(false);
    setError(null);
  };

  const handleRegionSelect = (r: string) => {
    setSelectedRegion(r);
    const coords = regionCoordinates[r];
    if (coords) {
      const nextRegion = {
        ...coords,
        latitudeDelta: 0.08,
        longitudeDelta: 0.08,
      };
      setRegion(nextRegion);
      setCoordinate(coords);
      setIsLocationConfirmed(false);
    }
  };

  const handleCurrentLocation = async () => {
    try {
      const currentPosition = await getCurrentPositionAsync();
      const nextRegion = {
        latitude: currentPosition.coords.latitude,
        longitude: currentPosition.coords.longitude,
        latitudeDelta: 0.04,
        longitudeDelta: 0.04,
      };

      setRegion(nextRegion);
      setCoordinate({
        latitude: nextRegion.latitude,
        longitude: nextRegion.longitude,
      });
      setIsLocationConfirmed(false);
    } catch {
      setCoordinate((currentCoordinate) => currentCoordinate ?? defaultCoordinate);
      setError(t('errors.LOCATION_PERMISSION_DENIED'));
    }
  };

  const handleConfirmLocation = () => {
    if (!coordinate) {
      Alert.alert(t('common.appName'), "Iltimos, avval xaritadan joylashuvni tanlang");
      return;
    }
    setIsLocationConfirmed(true);
    Alert.alert(t('common.appName'), "Joylashuv muvaffaqiyatli tasdiqlandi!");
  };

  const handleRegister = async () => {
    const payload = {
      phone,
      firstName,
      lastName,
      shopName,
      categoryId,
      addressText,
      latitude: coordinate?.latitude,
      longitude: coordinate?.longitude,
    };

    const result = sellerRegisterSchema.safeParse(payload);
    if (!result.success) {
      const key = getValidationMessage(result.error);
      setError(key ? t(key) : t('errors.VALIDATION_ERROR'));
      return;
    }

    try {
      setError(null);
      await register({
        ...result.data,
        phone: normalizePhone(result.data.phone),
      });
      Alert.alert(t('common.appName'), t('success.registered'));
    } catch (requestError) {
      if (requestError instanceof ApiRequestError) {
        Alert.alert(t('common.appName'), t(`errors.${requestError.code}`));
        return;
      }

      Alert.alert(t('common.appName'), t('errors.UNKNOWN_ERROR'));
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => navigation.navigate('Login')}>
            <Text style={styles.link}>{t('auth.hasAccount')}</Text>
          </Pressable>

          <View style={styles.hero}>
            <Text style={styles.title}>{t('auth.registerTitle')}</Text>
            <Text style={styles.subtitle}>{t('auth.registerSubtitle')}</Text>
          </View>

          <View style={styles.card}>
            <TextField
              label={t('auth.phone')}
              placeholder={t('placeholders.phone')}
              keyboardType="phone-pad"
              value={phone}
              onChangeText={(value) => {
                setPhone(formatPhoneInput(value));
                setError(null);
              }}
            />
            <TextField
              label={t('auth.firstName')}
              placeholder={t('placeholders.firstName')}
              value={firstName}
              onChangeText={(value) => {
                setFirstName(value);
                setError(null);
              }}
            />
            <TextField
              label={t('auth.lastName')}
              placeholder={t('placeholders.lastName')}
              value={lastName}
              onChangeText={(value) => {
                setLastName(value);
                setError(null);
              }}
            />
            <TextField
              label={t('auth.shopName')}
              placeholder={t('placeholders.shopName')}
              value={shopName}
              onChangeText={(value) => {
                setShopName(value);
                setError(null);
              }}
            />

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{t('auth.category')}</Text>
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
              label={t('auth.country') || "Davlat"}
              value="O'zbekiston"
              editable={false}
            />

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{t('auth.region') || "Viloyat"}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalChips}
              >
                {regionsList.map((r) => (
                  <CategoryChip
                    key={r}
                    label={r}
                    active={selectedRegion === r}
                    onPress={() => handleRegionSelect(r)}
                  />
                ))}
              </ScrollView>
            </View>

            <View style={styles.mapHeader}>
              <Text style={styles.mapHint}>{t('auth.pinHint')}</Text>
              <Pressable onPress={handleCurrentLocation}>
                <Text style={styles.actionText}>{t('common.currentLocation')}</Text>
              </Pressable>
            </View>
            <MapView
              style={[styles.map, isLocationConfirmed && styles.mapConfirmed]}
              region={region}
              onRegionChangeComplete={setRegion}
              onPress={handleMapPress}
            >
              {coordinate ? (
                <Marker
                  coordinate={coordinate}
                  pinColor={palette.primary}
                  draggable
                />
              ) : null}
            </MapView>

            <PrimaryButton
              label={isLocationConfirmed ? t('auth.locationConfirmed') : t('auth.confirmLocation')}
              variant={isLocationConfirmed ? 'primary' : 'ghost'}
              onPress={handleConfirmLocation}
              disabled={!coordinate}
            />

            <TextField
              label={t('auth.address')}
              placeholder={t('placeholders.address')}
              value={addressText}
              onChangeText={(value) => {
                setAddressText(value);
                setError(null);
              }}
              error={error}
              multiline
              style={styles.multiline}
            />

            <PrimaryButton
              label={t('common.register')}
              onPress={() => void handleRegister()}
              loading={authLoading}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: palette.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: spacing.xl,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  hero: {
    gap: spacing.sm,
  },
  title: {
    color: palette.text,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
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
  section: {
    gap: spacing.sm,
  },
  sectionLabel: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '600',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  horizontalChips: {
    flexDirection: 'row',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  mapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  mapHint: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  actionText: {
    color: palette.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  map: {
    height: 380,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
  },
  mapConfirmed: {
    borderColor: palette.success,
    borderWidth: 2.5,
  },
  multiline: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  link: {
    color: palette.primary,
    fontSize: 14,
    fontWeight: '700',
  },
});
