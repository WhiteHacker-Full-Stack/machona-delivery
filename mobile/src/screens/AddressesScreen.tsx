import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MapView, { MapPressEvent, Marker, Region } from '../components/AdaptiveMap';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { BackButton } from '../components/BackButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { TextField } from '../components/TextField';
import { palette, radius, spacing } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { useBreakpoint } from '../lib/responsive';
import { getCurrentPositionAsync, requestForegroundPermissionsAsync } from '../lib/location';
import { addressSchema, getValidationMessage } from '../lib/validation';
import { addressApi, ApiRequestError } from '../services/api';
import { Address, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Addresses'>;

const defaultRegion: Region = {
  latitude: 41.3111,
  longitude: 69.2797,
  latitudeDelta: 0.12,
  longitudeDelta: 0.12,
};

const makeRegion = (latitude: number, longitude: number): Region => ({
  latitude,
  longitude,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
});

export const AddressesScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const { session, locale, savedAddresses, syncAccount } = useAppContext();
  const { isDesktop } = useBreakpoint();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [addressText, setAddressText] = useState('');
  const [coordinate, setCoordinate] = useState<{ latitude: number; longitude: number } | null>(
    null,
  );
  const [region, setRegion] = useState<Region>(defaultRegion);
  const [error, setError] = useState<string | null>(null);

  const selectedAddress = useMemo(
    () => savedAddresses.find((address) => address.id === editingId) ?? null,
    [editingId, savedAddresses],
  );

  useEffect(() => {
    const loadAddresses = async () => {
      if (!session) {
        return;
      }

      try {
        setLoading(true);
        const response = await addressApi.list(locale, session.token);
        await syncAccount(response);
      } catch {
        setError(t('errors.NETWORK_ERROR'));
      } finally {
        setLoading(false);
      }
    };

    void loadAddresses();
  }, [locale, session, syncAccount, t]);

  useEffect(() => {
    const defaultAddress = savedAddresses.find((address) => address.isDefault) ?? savedAddresses[0];
    if (!defaultAddress) {
      return;
    }

    if (!editingId) {
      setRegion(makeRegion(defaultAddress.latitude, defaultAddress.longitude));
    }
  }, [editingId, savedAddresses]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setAddressText('');
    setCoordinate(null);
    setError(null);
  };

  const startEditing = (address: Address) => {
    setEditingId(address.id);
    setName(address.name);
    setAddressText(address.addressText);
    setCoordinate({
      latitude: address.latitude,
      longitude: address.longitude,
    });
    setRegion(makeRegion(address.latitude, address.longitude));
    setError(null);
  };

  const handleMapPress = (event: MapPressEvent) => {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    setCoordinate({ latitude, longitude });
    setError(null);
  };

  const handleUseCurrentLocation = async () => {
    try {
      const permission = await requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        setError(t('errors.LOCATION_PERMISSION_DENIED'));
        return;
      }

      const currentPosition = await getCurrentPositionAsync();
      const nextRegion = makeRegion(
        currentPosition.coords.latitude,
        currentPosition.coords.longitude,
      );

      setRegion(nextRegion);
      setCoordinate({
        latitude: nextRegion.latitude,
        longitude: nextRegion.longitude,
      });
      setError(null);
    } catch {
      setError(t('errors.LOCATION_PERMISSION_DENIED'));
    }
  };

  const handleSave = async () => {
    if (!session) {
      return;
    }

    const payload = {
      name,
      addressText,
      latitude: coordinate?.latitude,
      longitude: coordinate?.longitude,
      isDefault: selectedAddress?.isDefault ?? false,
    };

    const validationResult = addressSchema.safeParse(payload);
    if (!validationResult.success) {
      const key = getValidationMessage(validationResult.error);
      setError(key ? t(key) : t('errors.VALIDATION_ERROR'));
      return;
    }

    try {
      setSaving(true);
      const validPayload = {
        ...validationResult.data,
        isDefault: payload.isDefault,
      };
      const response = editingId
        ? await addressApi.update(editingId, validPayload, locale, session.token)
        : await addressApi.create(validPayload, locale, session.token);
      await syncAccount(response);
      resetForm();
      Alert.alert(t('common.appName'), t('success.addressSaved'));
    } catch (requestError) {
      if (requestError instanceof ApiRequestError) {
        setError(t(`errors.${requestError.code}`));
        return;
      }

      setError(t('errors.UNKNOWN_ERROR'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (addressId: string) => {
    if (!session) {
      return;
    }

    try {
      const response = await addressApi.remove(addressId, locale, session.token);
      await syncAccount(response);
      if (editingId === addressId) {
        resetForm();
      }
      Alert.alert(t('common.appName'), t('success.addressDeleted'));
    } catch (requestError) {
      if (requestError instanceof ApiRequestError) {
        setError(t(`errors.${requestError.code}`));
        return;
      }

      setError(t('errors.UNKNOWN_ERROR'));
    }
  };

  const handleSetDefault = async (addressId: string) => {
    if (!session) {
      return;
    }

    try {
      const response = await addressApi.setDefault(addressId, locale, session.token);
      await syncAccount(response);
      Alert.alert(t('common.appName'), t('success.defaultAddressUpdated'));
    } catch {
      setError(t('errors.UNKNOWN_ERROR'));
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

  const listBlock = (
    <View style={[styles.listCol, isDesktop ? styles.listColDesktop : null]}>
      <View style={styles.listCard}>
        <View style={styles.listHeader}>
          <Text style={styles.cardTitle}>{t('profile.myAddresses')}</Text>
          <Pressable onPress={resetForm}>
            <Text style={styles.actionText}>{t('addresses.addNew')}</Text>
          </Pressable>
        </View>

        {savedAddresses.length ? (
          savedAddresses.map((address) => (
            <Pressable
              key={address.id}
              onPress={() => startEditing(address)}
              style={[styles.addressRow, editingId === address.id ? styles.addressRowActive : null]}
            >
              <View style={styles.pinBadge}>
                <View style={styles.pinShape} />
              </View>
              <View style={styles.addressMeta}>
                <View style={styles.nameRow}>
                  <Text style={styles.addressName}>{address.name}</Text>
                  {address.isDefault ? (
                    <View style={styles.defaultBadge}>
                      <Text style={styles.defaultBadgeText}>{t('common.default')}</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.addressText} numberOfLines={2}>
                  {address.addressText}
                </Text>
                <View style={styles.addressActions}>
                  {!address.isDefault ? (
                    <Pressable onPress={() => void handleSetDefault(address.id)}>
                      <Text style={styles.actionText}>{t('addresses.setDefault')}</Text>
                    </Pressable>
                  ) : null}
                  <Pressable onPress={() => void handleDelete(address.id)}>
                    <Text style={styles.deleteText}>{t('common.delete')}</Text>
                  </Pressable>
                </View>
              </View>
            </Pressable>
          ))
        ) : (
          <Text style={styles.emptyText}>{t('addresses.empty')}</Text>
        )}
      </View>

      <View style={styles.formCard}>
        <Text style={styles.cardTitle}>
          {editingId ? t('addresses.editAddress') : t('addresses.newAddress')}
        </Text>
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
        <PrimaryButton
          label={t('addresses.saveAddress')}
          onPress={() => void handleSave()}
          loading={saving}
        />
        {editingId ? (
          <PrimaryButton label={t('common.cancel')} onPress={resetForm} variant="ghost" />
        ) : null}
      </View>
    </View>
  );

  const mapBlock = (
    <View style={[styles.mapCard, isDesktop ? styles.mapCardDesktop : null]}>
      <View style={styles.mapHeader}>
        <Text style={styles.mapHint}>{t('addresses.mapHint')}</Text>
        <Pressable onPress={handleUseCurrentLocation}>
          <Text style={styles.actionText}>{t('addresses.currentLocation')}</Text>
        </Pressable>
      </View>
      <MapView
        style={[styles.map, isDesktop ? styles.mapDesktop : null]}
        region={region}
        onRegionChangeComplete={setRegion}
        onPress={handleMapPress}
      >
        {savedAddresses.map((address) => (
          <Marker
            key={address.id}
            coordinate={{
              latitude: address.latitude,
              longitude: address.longitude,
            }}
            pinColor={editingId === address.id ? palette.primary : palette.accent}
            title={address.name}
            description={address.addressText}
          />
        ))}
        {coordinate ? <Marker coordinate={coordinate} pinColor={palette.primaryDark} /> : null}
      </MapView>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={[styles.content, isDesktop ? styles.contentDesktop : null]}>
        <View style={styles.headerRow}>
          <BackButton onPress={() => navigation.goBack()} />
          <Text style={styles.screenTitle}>{t('addresses.title')}</Text>
        </View>

        <Text style={styles.subtitle}>{t('addresses.subtitle')}</Text>

        {!isDesktop ? mapBlock : null}

        <View style={isDesktop ? styles.splitRow : undefined}>
          {listBlock}
          {isDesktop ? mapBlock : null}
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
  contentDesktop: {
    maxWidth: 1200,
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
  splitRow: {
    flexDirection: 'row',
    gap: spacing.xl,
    alignItems: 'flex-start',
  },
  listCol: {
    gap: spacing.lg,
  },
  listColDesktop: {
    flex: 1,
  },
  mapCard: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    gap: spacing.md,
  },
  mapCardDesktop: {
    flex: 1,
    alignSelf: 'stretch',
  },
  mapHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  mapHint: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  map: {
    height: 260,
    borderRadius: radius.lg,
  },
  mapDesktop: {
    height: '100%',
    minHeight: 460,
  },
  listCard: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    gap: spacing.md,
  },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    color: palette.text,
    fontSize: 17,
    fontWeight: '800',
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  addressRowActive: {
    borderColor: palette.primary,
    backgroundColor: palette.primarySoft,
  },
  pinBadge: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: palette.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinShape: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderBottomLeftRadius: 0,
    borderWidth: 2.5,
    borderColor: palette.primary,
    transform: [{ rotate: '-45deg' }],
  },
  addressMeta: {
    flex: 1,
    gap: 6,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  addressName: {
    color: palette.text,
    fontSize: 16,
    fontWeight: '800',
  },
  addressText: {
    color: palette.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  addressActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginTop: 2,
  },
  actionText: {
    color: palette.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  deleteText: {
    color: palette.danger,
    fontSize: 14,
    fontWeight: '700',
  },
  defaultBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: palette.primary,
  },
  defaultBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
  },
  emptyText: {
    color: palette.textMuted,
    fontSize: 14,
  },
  formCard: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    gap: spacing.md,
  },
  multiline: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
});
