import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import MapView, { Circle, Marker, Region } from '../components/AdaptiveMap';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { CartBar } from '../components/CartBar';
import { CategoryChip } from '../components/CategoryChip';
import { PrimaryButton } from '../components/PrimaryButton';
import { ShopCard } from '../components/ShopCard';
import { palette, radius, spacing } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { formatDistance, formatPrice } from '../lib/delivery';
import { gridColumns, useBreakpoint } from '../lib/responsive';
import {
  formatReverseGeocode,
  getCurrentPositionAsync,
  requestForegroundPermissionsAsync,
  reverseGeocodeAsync,
} from '../lib/location';
import { ApiRequestError, catalogApi } from '../services/api';
import {
  Category,
  DeliveryAddressOption,
  ProductSearchResult,
  RootStackParamList,
  ShopSummary,
} from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

const SEARCH_STEP_METERS = 1000;
const MAX_RADIUS_METERS = 10000;

export const HomeScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const {
    session,
    locale,
    cartItems,
    deliveryOptions,
    checkoutAddress,
    setDeliveryOptions,
    setCheckoutAddress,
  } = useAppContext();
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>(undefined);
  const [nearbyShops, setNearbyShops] = useState<ShopSummary[]>([]);
  const [productResults, setProductResults] = useState<ProductSearchResult[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [homeLoading, setHomeLoading] = useState(true);
  const [searchingNearby, setSearchingNearby] = useState(false);
  const [searchStatus, setSearchStatus] = useState('');
  const [currentRadius, setCurrentRadius] = useState(SEARCH_STEP_METERS);
  const [estimatedDeliveryFee, setEstimatedDeliveryFee] = useState(6200);
  const [mapRegion, setMapRegion] = useState<Region>({
    latitude: 41.3111,
    longitude: 69.2797,
    latitudeDelta: 0.06,
    longitudeDelta: 0.06,
  });
  const [error, setError] = useState<string | null>(null);
  const breakpoint = useBreakpoint();
  const shopColumns = gridColumns(breakpoint, 1, 2, 3);
  const pulse = useRef(new Animated.Value(0)).current;
  const stopSearchRef = useRef(false);
  const searchRunIdRef = useRef(0);
  const locationBootstrapDoneRef = useRef(false);

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, [pulse]);

  useEffect(() => {
    const bootstrapHome = async () => {
      if (locationBootstrapDoneRef.current) {
        return;
      }

      setHomeLoading(true);

      try {
        const categoryResponse = await catalogApi.getCategories(locale);
        setCategories(categoryResponse);

        const permission = await requestForegroundPermissionsAsync();
        if (permission.status !== 'granted') {
          setError(t('errors.LOCATION_PERMISSION_DENIED'));
          setHomeLoading(false);
          return;
        }

        const currentPosition = await getCurrentPositionAsync();
        const geocoded = await reverseGeocodeAsync({
          latitude: currentPosition.coords.latitude,
          longitude: currentPosition.coords.longitude,
        });

        const currentOption: DeliveryAddressOption = {
          id: 'current-gps',
          label: t('home.useCurrentLocation'),
          addressText: formatReverseGeocode(geocoded[0] ?? null),
          latitude: currentPosition.coords.latitude,
          longitude: currentPosition.coords.longitude,
          source: 'current',
        };

        const savedOption = deliveryOptions.find((option) => option.source === 'saved');
        const nextOptions = savedOption ? [currentOption, savedOption] : [currentOption];
        setDeliveryOptions(nextOptions);
        setCheckoutAddress(currentOption);
        setMapRegion({
          latitude: currentPosition.coords.latitude,
          longitude: currentPosition.coords.longitude,
          latitudeDelta: 0.06,
          longitudeDelta: 0.06,
        });
        locationBootstrapDoneRef.current = true;
        setError(null);
      } catch {
        locationBootstrapDoneRef.current = true;
        setError(t('errors.NETWORK_ERROR'));
      } finally {
        setHomeLoading(false);
      }
    };

    void bootstrapHome();
  }, [deliveryOptions, locale, setCheckoutAddress, setDeliveryOptions, t]);

  useEffect(() => {
    if (!checkoutAddress) {
      return;
    }

    searchRunIdRef.current += 1;
    const runId = searchRunIdRef.current;
    stopSearchRef.current = false;

    const runNearbySearch = async () => {
      setSearchingNearby(true);
      setNearbyShops([]);
      setSearchStatus(t('home.searchingHint'));
      setError(null);

      for (
        let radiusMeters = SEARCH_STEP_METERS;
        radiusMeters <= MAX_RADIUS_METERS;
        radiusMeters += SEARCH_STEP_METERS
      ) {
        if (stopSearchRef.current || searchRunIdRef.current !== runId) {
          setSearchStatus(t('home.searchStopped'));
          setSearchingNearby(false);
          return;
        }

        setCurrentRadius(radiusMeters);
        setEstimatedDeliveryFee(5000 + Math.max(1, Math.ceil(radiusMeters / 500)) * 1200);
        setSearchStatus(t('home.searchingRadius', { radius: radiusMeters }));

        try {
          const shops = await catalogApi.getNearbyShops(
            {
              latitude: checkoutAddress.latitude,
              longitude: checkoutAddress.longitude,
              radiusMeters,
              categoryId: selectedCategoryId,
            },
            locale,
          );

          if (shops.length > 0) {
            setNearbyShops(shops);
            setSearchStatus(t('home.shopsFound', { count: shops.length }));
            setSearchingNearby(false);
            return;
          }
        } catch (requestError) {
          if (requestError instanceof ApiRequestError) {
            setError(t(`errors.${requestError.code}`));
          } else {
            setError(t('errors.UNKNOWN_ERROR'));
          }
          setSearchingNearby(false);
          return;
        }

        await new Promise((resolve) => setTimeout(resolve, 250));
      }

      setSearchingNearby(false);
      setSearchStatus(t('home.noShopsFound'));
    };

    void runNearbySearch();

    return () => {
      stopSearchRef.current = true;
    };
  }, [checkoutAddress, locale, selectedCategoryId, t]);

  useEffect(() => {
    if (!checkoutAddress || searchQuery.trim().length < 2) {
      setProductResults([]);
      return;
    }

    const timer = setTimeout(() => {
      const loadSearchResults = async () => {
        try {
          const results = await catalogApi.searchProducts(
            {
              query: searchQuery,
              latitude: checkoutAddress.latitude,
              longitude: checkoutAddress.longitude,
              categoryId: selectedCategoryId,
            },
            locale,
          );
          setProductResults(results);
        } catch {
          setProductResults([]);
        }
      };

      void loadSearchResults();
    }, 350);

    return () => clearTimeout(timer);
  }, [checkoutAddress, locale, searchQuery, selectedCategoryId]);

  const cartTotal = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  const pulseScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.72, 1.34],
  });

  const pulseOpacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.46, 0],
  });

  if (homeLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centered}>
          <ActivityIndicator color={palette.primary} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.flex}>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            breakpoint.isDesktop ? styles.contentDesktop : null,
          ]}
        >
          <View style={styles.header}>
            <Pressable onPress={() => navigation.navigate('Addresses')} style={styles.addressRow}>
              <Text style={styles.addressLabel}>{t('home.currentAddress')}</Text>
              <View style={styles.addressValueRow}>
                <View style={styles.addressDot} />
                <Text style={styles.addressValue} numberOfLines={1}>
                  {checkoutAddress?.addressText ?? t('home.title')}
                </Text>
                <View style={styles.chevron} />
              </View>
            </Pressable>
            <Pressable onPress={() => navigation.navigate('Profile')} style={styles.profileButton}>
              <Text style={styles.profileButtonText}>
                {session?.user.firstName.slice(0, 1)}
                {session?.user.lastName.slice(0, 1)}
              </Text>
            </Pressable>
          </View>

          <Text style={styles.title}>{t('home.title')}</Text>

          <View style={styles.addressPanel}>
            <Text style={styles.sectionTitle}>{t('home.currentAddress')}</Text>
            <View style={styles.addressOptions}>
              {deliveryOptions.map((option) => {
                const active = option.id === checkoutAddress?.id;

                return (
                  <Pressable
                    key={option.id}
                    onPress={() => setCheckoutAddress(option)}
                    style={[styles.addressChip, active ? styles.addressChipActive : null]}
                  >
                    <Text
                      style={[
                        styles.addressChipLabel,
                        active ? styles.addressChipLabelActive : null,
                      ]}
                    >
                      {option.label}
                    </Text>
                    <Text
                      style={[
                        styles.addressChipText,
                        active ? styles.addressChipTextActive : null,
                      ]}
                      numberOfLines={2}
                    >
                      {option.addressText}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.mapCard}>
            <MapView
              style={styles.map}
              region={mapRegion}
              onRegionChangeComplete={setMapRegion}
            >
              {checkoutAddress ? (
                <>
                  <Marker
                    coordinate={{
                      latitude: checkoutAddress.latitude,
                      longitude: checkoutAddress.longitude,
                    }}
                    pinColor={palette.primary}
                  />
                  <Circle
                    center={{
                      latitude: checkoutAddress.latitude,
                      longitude: checkoutAddress.longitude,
                    }}
                    radius={currentRadius}
                    fillColor="rgba(37,99,235,0.12)"
                    strokeColor="rgba(37,99,235,0.35)"
                  />
                </>
              ) : null}
              {nearbyShops.map((shop) => (
                <Marker
                  key={shop.id}
                  coordinate={{ latitude: shop.latitude, longitude: shop.longitude }}
                  title={shop.name}
                  description={`${formatDistance(shop.distanceMeters)} • ${shop.addressText}`}
                  pinColor={palette.accent}
                />
              ))}
            </MapView>
            {searchingNearby ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.pulse,
                  {
                    opacity: pulseOpacity,
                    transform: [{ scale: pulseScale }],
                  },
                ]}
              />
            ) : null}
            <View style={styles.mapMeta}>
              <View>
                <Text style={styles.mapStatus}>{searchStatus}</Text>
                <Text style={styles.mapFee}>
                  {t('home.estimatedDelivery')}: {formatPrice(estimatedDeliveryFee)}
                </Text>
              </View>
              {searchingNearby ? (
                <PrimaryButton
                  label={t('common.stop')}
                  onPress={() => {
                    stopSearchRef.current = true;
                    setSearchingNearby(false);
                  }}
                  variant="ghost"
                />
              ) : (
                <PrimaryButton
                  label={t('common.retry')}
                  onPress={() => {
                    if (checkoutAddress) {
                      setCheckoutAddress({ ...checkoutAddress });
                    }
                  }}
                  variant="ghost"
                />
              )}
            </View>
          </View>

          <View style={styles.searchCard}>
            <TextInput
              placeholder={t('home.searchPlaceholder')}
              placeholderTextColor={palette.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              style={styles.searchInput}
            />
            <Text style={styles.sectionTitle}>{t('home.categories')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <CategoryChip
                label={t('home.clearFilter')}
                active={!selectedCategoryId}
                onPress={() => setSelectedCategoryId(undefined)}
              />
              {categories.map((category) => (
                <CategoryChip
                  key={category.id}
                  label={category.name}
                  active={selectedCategoryId === category.id}
                  onPress={() => setSelectedCategoryId(category.id)}
                />
              ))}
            </ScrollView>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {searchQuery.trim().length >= 2 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('home.productResults')}</Text>
              <View style={styles.productResults}>
                {productResults.map((product) => (
                  <Pressable
                    key={product.id}
                    onPress={() => navigation.navigate('ShopDetails', { shopId: product.shop.id })}
                    style={styles.searchResultCard}
                  >
                    <Image source={{ uri: product.imageUrl }} style={styles.searchResultImage} />
                    <View style={styles.searchResultContent}>
                      <Text style={styles.searchResultName}>{product.name}</Text>
                      <Text style={styles.searchResultShop}>{product.shop.name}</Text>
                      <Text style={styles.searchResultMeta}>
                        {formatPrice(product.price)}
                        {product.deliveryFee ? `  •  ${formatPrice(product.deliveryFee)}` : ''}
                      </Text>
                    </View>
                  </Pressable>
                ))}
                {!productResults.length ? (
                  <Text style={styles.empty}>{t('home.noShopsFound')}</Text>
                ) : null}
              </View>
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('home.nearbyShops')}</Text>
            <View style={styles.shopsGrid}>
              {nearbyShops.map((shop) => (
                <View
                  key={shop.id}
                  style={shopColumns === 1 ? styles.gridCellFull : shopColumns === 2 ? styles.gridCellHalf : styles.gridCellThird}
                >
                  <ShopCard
                    shop={shop}
                    onPress={() => navigation.navigate('ShopDetails', { shopId: shop.id })}
                  />
                </View>
              ))}
              {!nearbyShops.length && !searchingNearby ? (
                <Text style={styles.empty}>{t('home.noShopsFound')}</Text>
              ) : null}
            </View>
          </View>
        </ScrollView>

        {cartItems.length > 0 ? (
          <View style={styles.cartBar}>
            <CartBar
              itemsCount={cartItems.reduce((sum, item) => sum + item.quantity, 0)}
              total={cartTotal}
              label={t('cart.title')}
              subtitle={t('cart.items', {
                count: cartItems.reduce((sum, item) => sum + item.quantity, 0),
              })}
              onPress={() => navigation.navigate('Cart')}
            />
          </View>
        ) : null}
      </View>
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
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: spacing.xl,
    gap: spacing.xl,
    paddingBottom: 120,
  },
  contentDesktop: {
    maxWidth: 1120,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.lg,
  },
  addressRow: {
    flex: 1,
    gap: 4,
  },
  addressLabel: {
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  addressValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  addressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: palette.primary,
  },
  addressValue: {
    flex: 1,
    color: palette.text,
    fontSize: 16,
    fontWeight: '800',
  },
  chevron: {
    width: 7,
    height: 7,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    borderColor: palette.textMuted,
    transform: [{ rotate: '-45deg' }],
    marginTop: -4,
  },
  brand: {
    color: palette.primary,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 2,
  },
  title: {
    color: palette.text,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '800',
  },
  subtitle: {
    color: palette.textMuted,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 6,
    maxWidth: 280,
  },
  profileButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: palette.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileButtonText: {
    color: palette.primaryDark,
    fontSize: 16,
    fontWeight: '800',
  },
  addressPanel: {
    gap: spacing.sm,
  },
  addressOptions: {
    gap: spacing.sm,
  },
  addressChip: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    gap: 4,
  },
  addressChipActive: {
    backgroundColor: palette.primary,
    borderColor: palette.primary,
  },
  addressChipLabel: {
    color: palette.text,
    fontSize: 13,
    fontWeight: '800',
  },
  addressChipLabelActive: {
    color: palette.surface,
  },
  addressChipText: {
    color: palette.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  addressChipTextActive: {
    color: 'rgba(255,255,255,0.85)',
  },
  mapCard: {
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    overflow: 'hidden',
    shadowColor: palette.shadow,
    shadowOpacity: 0.2,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 18 },
    elevation: 5,
  },
  map: {
    height: 240,
  },
  pulse: {
    position: 'absolute',
    top: 80,
    alignSelf: 'center',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(37,99,235,0.22)',
  },
  mapMeta: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  mapStatus: {
    color: palette.text,
    fontSize: 16,
    fontWeight: '800',
  },
  mapFee: {
    color: palette.textMuted,
    fontSize: 14,
    marginTop: 6,
  },
  searchCard: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    gap: spacing.md,
  },
  searchInput: {
    minHeight: 56,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    paddingHorizontal: spacing.md,
    color: palette.text,
    backgroundColor: palette.background,
    outlineWidth: 0,
    fontSize: 16,
  },
  section: {
    gap: spacing.md,
  },
  sectionTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '800',
  },
  shopsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.md,
  },
  gridCellFull: {
    width: '100%',
  },
  gridCellHalf: {
    width: '48.5%',
  },
  gridCellThird: {
    width: '32%',
  },
  productResults: {
    gap: spacing.md,
  },
  searchResultCard: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: palette.surface,
  },
  searchResultImage: {
    width: 72,
    height: 72,
    borderRadius: radius.lg,
  },
  searchResultContent: {
    flex: 1,
    gap: 6,
  },
  searchResultName: {
    color: palette.text,
    fontSize: 16,
    fontWeight: '800',
  },
  searchResultShop: {
    color: palette.textMuted,
    fontSize: 14,
  },
  searchResultMeta: {
    color: palette.primaryDark,
    fontSize: 14,
    fontWeight: '700',
  },
  empty: {
    color: palette.textMuted,
    fontSize: 14,
  },
  error: {
    color: palette.danger,
    fontSize: 14,
  },
  cartBar: {
    position: 'absolute',
    right: spacing.xl,
    left: spacing.xl,
    bottom: spacing.xl,
  },
});
