import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { BackButton } from '../components/BackButton';
import { CartBar } from '../components/CartBar';
import { CategoryChip } from '../components/CategoryChip';
import { PrimaryButton } from '../components/PrimaryButton';
import { ProductCard } from '../components/ProductCard';
import { palette, radius, spacing } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { formatDistance, formatPrice } from '../lib/delivery';
import { gridColumns, useBreakpoint } from '../lib/responsive';
import { ApiRequestError, catalogApi } from '../services/api';
import { RootStackParamList, ShopDetails } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'ShopDetails'>;

export const ShopDetailsScreen = ({ navigation, route }: Props) => {
  const { t } = useTranslation();
  const { locale, checkoutAddress, addToCart, cartItems, updateCartItemQuantity } = useAppContext();
  const breakpoint = useBreakpoint();
  const productColumns = gridColumns(breakpoint, 2, 3, 4);
  const [shop, setShop] = useState<ShopDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>(undefined);

  useEffect(() => {
    const loadShop = async () => {
      try {
        setLoading(true);
        const result = await catalogApi.getShopDetails(
          route.params.shopId,
          {
            latitude: checkoutAddress?.latitude,
            longitude: checkoutAddress?.longitude,
          },
          locale,
        );
        setShop(result);
        setError(null);
      } catch (requestError) {
        if (requestError instanceof ApiRequestError) {
          setError(t(`errors.${requestError.code}`));
        } else {
          setError(t('errors.UNKNOWN_ERROR'));
        }
      } finally {
        setLoading(false);
      }
    };

    void loadShop();
  }, [checkoutAddress?.latitude, checkoutAddress?.longitude, locale, route.params.shopId, t]);

  const cartTotal = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  const visibleGroups = useMemo(() => {
    if (!shop) {
      return [];
    }

    const query = searchQuery.trim().toLowerCase();

    return shop.productGroups
      .filter((group) => !selectedCategoryId || group.categoryId === selectedCategoryId)
      .map((group) => ({
        ...group,
        products: query
          ? group.products.filter((product) => product.name.toLowerCase().includes(query))
          : group.products,
      }))
      .filter((group) => group.products.length > 0);
  }, [searchQuery, selectedCategoryId, shop]);

  const cellStyle =
    productColumns === 2 ? styles.gridCellHalf : productColumns === 3 ? styles.gridCellThird : styles.gridCellQuarter;

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!shop || error) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centered}>
          <Text style={styles.error}>{error ?? t('errors.SHOP_NOT_FOUND')}</Text>
          <View style={styles.backButtonWrap}>
            <PrimaryButton label={t('common.retry')} onPress={() => navigation.goBack()} variant="ghost" />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.flex}>
        <ScrollView
          contentContainerStyle={[styles.content, breakpoint.isDesktop ? styles.contentDesktop : null]}
        >
          <View style={styles.headerRow}>
            <BackButton onPress={() => navigation.goBack()} />
            <View style={styles.headerMeta}>
              <Text style={styles.name} numberOfLines={1}>
                {shop.name}
              </Text>
              <Text style={styles.metaLine}>
                ★ {shop.rating.toFixed(1)}
                {shop.distanceMeters !== null ? ` • ${formatDistance(shop.distanceMeters)}` : ''}
                {' • '}
                {formatPrice(shop.deliveryFee ?? 0)}
              </Text>
            </View>
          </View>

          <View style={styles.searchRow}>
            <View style={styles.searchDot} />
            <TextInput
              placeholder={t('home.searchPlaceholder')}
              placeholderTextColor={palette.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              style={styles.searchInput}
            />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
            <CategoryChip
              label={t('home.clearFilter')}
              active={!selectedCategoryId}
              onPress={() => setSelectedCategoryId(undefined)}
            />
            {shop.productGroups.map((group) => (
              <CategoryChip
                key={group.categoryId}
                label={group.categoryName}
                active={selectedCategoryId === group.categoryId}
                onPress={() => setSelectedCategoryId(group.categoryId)}
              />
            ))}
          </ScrollView>

          <View style={styles.groups}>
            {visibleGroups.map((group) => (
              <View key={group.categoryId} style={styles.group}>
                <Text style={styles.groupTitle}>{group.categoryName}</Text>
                <View style={styles.productGrid}>
                  {group.products.map((product) => {
                    const cartLine = cartItems.find((item) => item.product.id === product.id);
                    const quantity = cartLine?.quantity ?? 0;

                    return (
                      <View key={product.id} style={cellStyle}>
                        <ProductCard
                          product={product}
                          quantity={quantity}
                          onIncrease={() =>
                            quantity === 0
                              ? addToCart(product, shop)
                              : updateCartItemQuantity(product.id, quantity + 1)
                          }
                          onDecrease={() => updateCartItemQuantity(product.id, quantity - 1)}
                        />
                      </View>
                    );
                  })}
                </View>
              </View>
            ))}
            {!visibleGroups.length ? <Text style={styles.empty}>{t('home.noShopsFound')}</Text> : null}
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
    padding: spacing.xl,
  },
  content: {
    padding: spacing.xl,
    gap: spacing.lg,
    paddingBottom: 120,
  },
  contentDesktop: {
    maxWidth: 1120,
    width: '100%',
    alignSelf: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerMeta: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  name: {
    color: palette.text,
    fontSize: 20,
    fontWeight: '800',
  },
  metaLine: {
    color: palette.textMuted,
    fontSize: 13,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 48,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.background,
    paddingHorizontal: spacing.md,
  },
  searchDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: palette.textMuted,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: palette.text,
    outlineWidth: 0,
  },
  categoryScroll: {
    flexGrow: 0,
  },
  groups: {
    gap: spacing.xl,
  },
  group: {
    gap: spacing.md,
  },
  groupTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '800',
  },
  productGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.md,
  },
  gridCellHalf: {
    width: '48.5%',
  },
  gridCellThird: {
    width: '32%',
  },
  gridCellQuarter: {
    width: '24%',
  },
  cartBar: {
    position: 'absolute',
    right: spacing.xl,
    left: spacing.xl,
    bottom: spacing.xl,
  },
  error: {
    color: palette.danger,
    fontSize: 15,
    textAlign: 'center',
  },
  backButtonWrap: {
    marginTop: spacing.lg,
    width: '100%',
  },
  empty: {
    color: palette.textMuted,
    fontSize: 14,
  },
});
