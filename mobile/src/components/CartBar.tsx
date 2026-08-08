import { Pressable, StyleSheet, Text, View } from 'react-native';

import { palette, radius, spacing } from '../constants/theme';
import { formatPrice } from '../lib/delivery';

type CartBarProps = {
  itemsCount: number;
  total: number;
  onPress: () => void;
  label: string;
  subtitle?: string;
};

export const CartBar = ({ itemsCount, total, onPress, label, subtitle }: CartBarProps) => (
  <Pressable onPress={onPress} style={styles.container}>
    <View>
      <Text style={styles.title}>{label}</Text>
      <Text style={styles.subtitle}>{subtitle ?? `${itemsCount} items`}</Text>
    </View>
    <Text style={styles.total}>{formatPrice(total)}</Text>
  </Pressable>
);

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: palette.primary,
    shadowColor: palette.primaryDark,
    shadowOpacity: 0.28,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 12 },
    elevation: 4,
  },
  title: {
    color: palette.surface,
    fontSize: 16,
    fontWeight: '800',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.84)',
    fontSize: 13,
    marginTop: 2,
  },
  total: {
    color: palette.surface,
    fontSize: 17,
    fontWeight: '800',
  },
});
