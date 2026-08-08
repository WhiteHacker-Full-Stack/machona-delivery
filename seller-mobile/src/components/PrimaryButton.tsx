import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { palette, radius } from '../constants/theme';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
};

export const PrimaryButton = ({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
}: Props) => {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        variant === 'primary' ? styles.primary : styles.ghost,
        pressed && !disabled && !loading ? styles.pressed : null,
        disabled || loading ? (variant === 'primary' ? styles.disabled : styles.disabledGhost) : null,
      ]}
    >
      <View pointerEvents="none">
        {loading ? (
          <ActivityIndicator color={variant === 'primary' ? palette.surface : palette.primary} />
        ) : (
          <Text style={variant === 'primary' ? styles.primaryText : styles.ghostText}>{label}</Text>
        )}
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    minHeight: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundColor: palette.primary,
    shadowColor: palette.shadow,
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 12 },
    elevation: 4,
  },
  ghost: {
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
  disabled: {
    opacity: 0.65,
  },
  disabledGhost: {
    opacity: 0.6,
  },
  primaryText: {
    color: palette.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  ghostText: {
    color: palette.primary,
    fontSize: 16,
    fontWeight: '700',
  },
});
