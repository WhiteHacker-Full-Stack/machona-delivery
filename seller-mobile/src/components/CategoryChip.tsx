import { Pressable, StyleSheet, Text } from 'react-native';

import { palette, radius, spacing } from '../constants/theme';

type Props = {
  label: string;
  active?: boolean;
  onPress: () => void;
};

export const CategoryChip = ({ label, active = false, onPress }: Props) => (
  <Pressable
    accessibilityRole="button"
    accessibilityState={{ selected: active }}
    onPress={onPress}
    style={[styles.chip, active ? styles.chipActive : null]}
  >
    <Text style={[styles.text, active ? styles.textActive : null]}>{label}</Text>
  </Pressable>
);

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderRadius: radius.pill,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    marginRight: spacing.sm,
    marginBottom: spacing.sm,
  },
  chipActive: {
    backgroundColor: palette.primary,
    borderColor: palette.primary,
  },
  text: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '700',
  },
  textActive: {
    color: palette.surface,
  },
});
