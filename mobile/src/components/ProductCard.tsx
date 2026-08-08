import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { palette, radius, spacing } from '../constants/theme';
import { formatPrice } from '../lib/delivery';
import { Product } from '../types';

type ProductCardProps = {
  product: Product;
  quantity: number;
  onIncrease: () => void;
  onDecrease: () => void;
};

export const ProductCard = ({ product, quantity, onIncrease, onDecrease }: ProductCardProps) => (
  <View style={styles.card}>
    <Image source={{ uri: product.imageUrl }} style={styles.image} />
    <View style={styles.content}>
      <Text style={styles.name} numberOfLines={2}>
        {product.name}
      </Text>
      <Text style={styles.weight}>
        {product.weight} {product.unit}
      </Text>
      <View style={styles.footer}>
        <Text style={styles.price}>{formatPrice(product.price)}</Text>
        {quantity > 0 ? (
          <View style={styles.stepper}>
            <Pressable onPress={onDecrease} style={styles.stepperButton}>
              <Text style={styles.stepperSymbol}>−</Text>
            </Pressable>
            <Text style={styles.stepperValue}>{quantity}</Text>
            <Pressable onPress={onIncrease} style={styles.stepperButton}>
              <Text style={styles.stepperSymbol}>+</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={onIncrease} style={styles.addButton}>
            <Text style={styles.addButtonSymbol}>+</Text>
          </Pressable>
        )}
      </View>
    </View>
  </View>
);

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: radius.lg,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  image: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 16,
    backgroundColor: palette.surfaceMuted,
  },
  content: {
    gap: 4,
  },
  name: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 19,
  },
  weight: {
    color: palette.textMuted,
    fontSize: 12,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  price: {
    color: palette.primaryDark,
    fontSize: 15,
    fontWeight: '800',
  },
  addButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: palette.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonSymbol: {
    color: palette.primaryDark,
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 20,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: palette.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  stepperButton: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperSymbol: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 17,
  },
  stepperValue: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800',
    minWidth: 12,
    textAlign: 'center',
  },
});
