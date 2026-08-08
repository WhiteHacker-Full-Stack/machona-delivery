import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import MapView, { MapPressEvent, Marker, Region } from '../components/AdaptiveMap';

import { AnimatedScreen } from '../components/AnimatedScreen';
import { PrimaryButton } from '../components/PrimaryButton';
import { SegmentedControl } from '../components/SegmentedControl';
import { TextField } from '../components/TextField';
import { palette, radius, spacing } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { useBreakpoint } from '../lib/responsive';
import { getCurrentPositionAsync, requestForegroundPermissionsAsync } from '../lib/location';
import { addressSchema, getValidationMessage } from '../lib/validation';
import { ApiRequestError } from '../services/api';
import { RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Address'>;
type AddressMode = 'map' | 'manual';

const defaultRegion: Region = {
  latitude: 41.3111,
  longitude: 69.2797,
  latitudeDelta: 0.12,
  longitudeDelta: 0.12,
};

const defaultCoordinate = {
  latitude: defaultRegion.latitude,
  longitude: defaultRegion.longitude,
};

export const AddressScreen = ({ route }: Props) => {
  const { t } = useTranslation();
  const { register, authLoading } = useAppContext();
  const { isMobile, isDesktop } = useBreakpoint();
  const [mode, setMode] = useState<AddressMode>('map');
  const [name, setName] = useState('');
  const [addressText, setAddressText] = useState('');
  const [region, setRegion] = useState<Region>(defaultRegion);
  const [coordinate, setCoordinate] = useState<{ latitude: number; longitude: number } | null>(
    defaultCoordinate,
  );
  const [error, setError] = useState<string | null>(null);

  const showMap = mode === 'map';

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
        const nextRegion: Region = {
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
    setError(null);
  };

  const handleSave = async () => {
    const payload = {
      name,
      addressText,
      latitude: coordinate?.latitude,
      longitude: coordinate?.longitude,
    };

    const result = addressSchema.safeParse(payload);

    if (!result.success) {
      const key = getValidationMessage(result.error);
      setError(key ? t(key) : t('errors.VALIDATION_ERROR'));
      return;
    }

    try {
      setError(null);
      await register({
        phone: route.params.phone,
        firstName: route.params.firstName,
        lastName: route.params.lastName,
        address: {
          name: name.trim(),
          addressText: addressText.trim(),
          latitude: coordinate!.latitude,
          longitude: coordinate!.longitude,
          isDefault: true,
        },
      });
    } catch (requestError) {
      if (requestError instanceof ApiRequestError) {
        setError(t(`errors.${requestError.code}`));
        return;
      }

      setError(t('errors.UNKNOWN_ERROR'));
    }
  };

  const handleCurrentLocation = async () => {
    try {
      const currentPosition = await getCurrentPositionAsync();
      const nextRegion: Region = {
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
      setCoordinate((currentCoordinate) => currentCoordinate ?? defaultCoordinate);
      setError(t('errors.LOCATION_PERMISSION_DENIED'));
    }
  };

  const mapBlock = (
    <View style={[styles.mapBlock, isDesktop && showMap ? styles.mapBlockDesktop : null]}>
      <View style={styles.mapHeader}>
        <Text style={styles.mapHint}>{t('auth.pinHint')}</Text>
        <Pressable onPress={handleCurrentLocation}>
          <Text style={styles.locationAction}>{t('auth.currentLocation')}</Text>
        </Pressable>
      </View>
      <MapView
        style={[styles.map, isDesktop ? styles.mapDesktop : null]}
        region={region}
        onRegionChangeComplete={setRegion}
        onPress={handleMapPress}
      >
        {coordinate ? <Marker coordinate={coordinate} pinColor={palette.primary} /> : null}
      </MapView>
    </View>
  );

  const formBlock = (
    <AnimatedScreen style={[styles.card, isDesktop && showMap ? styles.cardSplit : null]}>
      <SegmentedControl
        value={mode}
        onChange={setMode}
        options={[
          { label: t('auth.viaMap'), value: 'map' },
          { label: t('auth.viaManual'), value: 'manual' },
        ]}
      />

      {!isDesktop && showMap ? mapBlock : null}

      <TextField
        label={t('auth.addressName')}
        placeholder={t('placeholders.addressName')}
        value={name}
        onChangeText={(value) => {
          setName(value);
          setError(null);
        }}
      />
      <TextField
        label={t('auth.addressText')}
        placeholder={t('placeholders.addressText')}
        value={addressText}
        onChangeText={(value) => {
          setAddressText(value);
          setError(null);
        }}
        multiline
        style={styles.multiline}
        error={error}
      />
      <PrimaryButton label={t('common.save')} onPress={handleSave} loading={authLoading} />
    </AnimatedScreen>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.hero}>
            <Text style={styles.title}>{t('auth.addressTitle')}</Text>
            <Text style={styles.subtitle}>{t('auth.addressSubtitle')}</Text>
          </View>

          <View style={isDesktop && showMap ? styles.splitRow : undefined}>
            {formBlock}
            {isDesktop && showMap ? mapBlock : null}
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
    flexGrow: 1,
    padding: spacing.xl,
    gap: spacing.xl,
  },
  hero: {
    paddingTop: spacing.md,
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
    fontSize: 16,
    lineHeight: 24,
  },
  splitRow: {
    flexDirection: 'row',
    gap: spacing.xl,
    alignItems: 'flex-start',
  },
  card: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    gap: spacing.md,
    shadowColor: palette.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 18 },
    elevation: 4,
  },
  cardSplit: {
    flex: 1,
    maxWidth: 480,
  },
  mapBlock: {
    gap: spacing.sm,
  },
  mapBlockDesktop: {
    flex: 1,
  },
  mapHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mapHint: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '600',
  },
  locationAction: {
    color: palette.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  map: {
    height: 220,
    borderRadius: radius.lg,
  },
  mapDesktop: {
    height: '100%',
    minHeight: 480,
    borderRadius: radius.xl,
  },
  multiline: {
    minHeight: 96,
    textAlignVertical: 'top',
    paddingTop: spacing.md,
  },
});
