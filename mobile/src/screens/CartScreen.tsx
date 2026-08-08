import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { CategoryChip } from '../components/CategoryChip';
import { PrimaryButton } from '../components/PrimaryButton';
import { QuantityStepper } from '../components/QuantityStepper';
import { palette, radius, spacing } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { calculateDeliveryFee, formatPrice } from '../lib/delivery';
import { calculateDistanceMeters } from '../lib/location';
import { useBreakpoint } from '../lib/responsive';
import { ApiRequestError, orderApi } from '../services/api';
import { RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Cart'>;

export const CartScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const { isDesktop } = useBreakpoint();
  const {
    session,
    locale,
    cartItems,
    cartShop,
    deliveryOptions,
    checkoutAddress,
    setCheckoutAddress,
    updateCartItemQuantity,
    clearCart,
  } = useAppContext();
  const [placingOrder, setPlacingOrder] = useState(false);

  const subtotal = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const deliveryFee =
    cartShop && checkoutAddress
      ? calculateDeliveryFee(
          calculateDistanceMeters(
            checkoutAddress.latitude,
            checkoutAddress.longitude,
            cartShop.latitude,
            cartShop.longitude,
          ),
        )
      : 0;
  const total = subtotal + deliveryFee;

  const handlePlaceOrder = async () => {
    if (!session || !cartShop || !checkoutAddress) {
      Alert.alert(t('common.appName'), t('errors.UNAUTHORIZED'));
      return;
    }

    try {
      setPlacingOrder(true);
      const order = await orderApi.create(
        {
          shopId: cartShop.id,
          deliveryPrice: deliveryFee,
          deliveryAddress: {
            label: checkoutAddress.label,
            addressText: checkoutAddress.addressText,
            latitude: checkoutAddress.latitude,
            longitude: checkoutAddress.longitude,
          },
          items: cartItems.map((item) => ({
            productId: item.product.id,
            quantity: item.quantity,
          })),
        },
        locale,
        session.token,
      );
      clearCart();
      navigation.replace('OrderTracking', {
        orderId: order.id,
      });
    } catch (error) {
      if (error instanceof ApiRequestError) {
        Alert.alert(t('common.appName'), t(`errors.${error.code}`));
      } else {
        Alert.alert(t('common.appName'), t('errors.UNKNOWN_ERROR'));
      }
    } finally {
      setPlacingOrder(false);
    }
  };

  if (!cartItems.length) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon} />
          <Text style={styles.emptyTitle}>{t('cart.empty')}</Text>
          <PrimaryButton label={t('home.nearbyShops')} onPress={() => navigation.navigate('Home')} variant="ghost" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={[styles.content, isDesktop ? styles.contentDesktop : null]}>
        <Text style={styles.title}>{t('cart.title')}</Text>
        <Text style={styles.subtitle}>{t('cart.items', { count: cartItems.length })}</Text>

        <View style={[styles.layout, isDesktop ? styles.layoutRow : null]}>
          <View style={[styles.itemsCol, isDesktop ? styles.itemsColDesktop : null]}>
            {cartItems.map((item) => (
              <View key={item.product.id} style={styles.cartCard}>
                <View style={styles.cartInfo}>
                  <Text style={styles.productName}>{item.product.name}</Text>
                  <Text style={styles.productMeta}>
                    {item.product.weight} {item.product.unit}
                  </Text>
                  <Text style={styles.productPrice}>
                    {formatPrice(item.product.price * item.quantity)}
                  </Text>
                </View>
                <QuantityStepper
                  value={item.quantity}
                  onDecrease={() => updateCartItemQuantity(item.product.id, item.quantity - 1)}
                  onIncrease={() => updateCartItemQuantity(item.product.id, item.quantity + 1)}
                />
              </View>
            ))}
          </View>

          <View style={[styles.summaryCol, isDesktop ? styles.summaryColDesktop : null]}>
            <View style={styles.addressBlock}>
              <Text style={styles.blockTitle}>{t('cart.chooseAddress')}</Text>
              <View style={styles.addressOptions}>
                {deliveryOptions.map((option) => (
                  <CategoryChip
                    key={option.id}
                    label={option.label}
                    active={option.id === checkoutAddress?.id}
                    onPress={() => setCheckoutAddress(option)}
                  />
                ))}
              </View>
              <Text style={styles.addressText}>{checkoutAddress?.addressText}</Text>
            </View>

            <View style={styles.summaryCard}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>{t('cart.subtotal')}</Text>
                <Text style={styles.summaryValue}>{formatPrice(subtotal)}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>{t('cart.deliveryFee')}</Text>
                <Text style={styles.summaryValue}>{formatPrice(deliveryFee)}</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.summaryRow}>
                <Text style={styles.totalLabel}>{t('cart.total')}</Text>
                <Text style={styles.totalValue}>{formatPrice(total)}</Text>
              </View>

              <PrimaryButton
                label={t('cart.order')}
                onPress={() => void handlePlaceOrder()}
                loading={placingOrder}
              />
              <PrimaryButton label={t('cart.clear')} onPress={clearCart} variant="ghost" />
            </View>
          </View>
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
  content: {
    padding: spacing.xl,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  contentDesktop: {
    maxWidth: 1120,
    width: '100%',
    alignSelf: 'center',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: palette.surfaceMuted,
    borderWidth: 2,
    borderColor: palette.border,
    borderStyle: 'dashed',
  },
  emptyTitle: {
    color: palette.textMuted,
    fontSize: 16,
    fontWeight: '700',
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
  },
  layout: {
    gap: spacing.xl,
  },
  layoutRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  itemsCol: {
    gap: spacing.md,
  },
  itemsColDesktop: {
    flex: 1.4,
  },
  summaryCol: {
    gap: spacing.lg,
  },
  summaryColDesktop: {
    flex: 1,
  },
  cartCard: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  cartInfo: {
    flex: 1,
    gap: 6,
  },
  productName: {
    color: palette.text,
    fontSize: 16,
    fontWeight: '800',
  },
  productMeta: {
    color: palette.textMuted,
    fontSize: 13,
  },
  productPrice: {
    color: palette.primaryDark,
    fontSize: 15,
    fontWeight: '800',
  },
  addressBlock: {
    gap: spacing.md,
  },
  blockTitle: {
    color: palette.text,
    fontSize: 16,
    fontWeight: '800',
  },
  addressOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  addressText: {
    color: palette.textMuted,
    fontSize: 14,
    lineHeight: 22,
  },
  summaryCard: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    gap: spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  summaryLabel: {
    color: palette.textMuted,
    fontSize: 15,
  },
  summaryValue: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: palette.surfaceMuted,
  },
  totalLabel: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '800',
  },
  totalValue: {
    color: palette.primaryDark,
    fontSize: 18,
    fontWeight: '800',
  },
});
