import { Pressable, StyleSheet, Text, View } from 'react-native';

import { palette, radius, spacing } from '../constants/theme';

type QuantityStepperProps = {
  value: number;
  onDecrease: () => void;
  onIncrease: () => void;
};

export const QuantityStepper = ({
  value,
  onDecrease,
  onIncrease,
}: QuantityStepperProps) => (
  <View style={styles.container}>
    <Pressable onPress={onDecrease} style={styles.button}>
      <Text style={styles.symbol}>-</Text>
    </Pressable>
    <Text style={styles.value}>{value}</Text>
    <Pressable onPress={onIncrease} style={styles.button}>
      <Text style={styles.symbol}>+</Text>
    </Pressable>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    backgroundColor: palette.surfaceMuted,
    padding: 4,
    gap: spacing.sm,
  },
  button: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.surface,
  },
  symbol: {
    color: palette.primary,
    fontSize: 18,
    fontWeight: '800',
  },
  value: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '800',
    minWidth: 18,
    textAlign: 'center',
  },
});
