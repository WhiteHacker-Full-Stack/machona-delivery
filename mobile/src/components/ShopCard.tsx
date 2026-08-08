import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { palette, radius, spacing } from '../constants/theme';
import { formatDistance, formatPrice } from '../lib/delivery';
import { ShopSummary } from '../types';

type ShopCardProps = {
  shop: ShopSummary;
  onPress: () => void;
};

export const ShopCard = ({ shop, onPress }: ShopCardProps) => (
  <Pressable onPress={onPress} style={styles.card}>
    {shop.imageUrl ? (
      <Image source={{ uri: shop.imageUrl }} style={styles.image} />
    ) : (
      <View style={[styles.image, styles.placeholder]}>
        <Text style={styles.placeholderText}>{shop.name.slice(0, 1)}</Text>
      </View>
    )}
    <View style={styles.content}>
      <Text style={styles.name} numberOfLines={1}>
        {shop.name}
      </Text>
      <Text style={styles.meta} numberOfLines={1}>
        {shop.categoryName} • {formatDistance(shop.distanceMeters)}
      </Text>
      <View style={styles.row}>
        <Text style={styles.rating}>★ {shop.rating.toFixed(1)}</Text>
        <Text style={styles.fee}>{formatPrice(shop.deliveryFee)}</Text>
      </View>
    </View>
  </Pressable>
);

const styles = StyleSheet.create({
  card: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.lg,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  image: {
    width: 68,
    height: 68,
    borderRadius: 18,
  },
  placeholder: {
    backgroundColor: palette.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: {
    color: palette.primary,
    fontSize: 24,
    fontWeight: '800',
  },
  content: {
    flex: 1,
    gap: 3,
    minWidth: 0,
  },
  name: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  meta: {
    color: palette.textMuted,
    fontSize: 13,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 2,
  },
  rating: {
    color: palette.text,
    fontSize: 13,
    fontWeight: '700',
  },
  fee: {
    color: palette.textMuted,
    fontSize: 13,
  },
});
