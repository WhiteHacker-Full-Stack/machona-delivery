import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';

import { palette, radius, spacing } from '../constants/theme';

type Props = TextInputProps & {
  label: string;
  error?: string | null;
};

export const TextField = ({ label, error, style, ...props }: Props) => (
  <View style={styles.wrapper}>
    <Text style={styles.label}>{label}</Text>
    <TextInput
      placeholderTextColor={palette.textMuted}
      style={[styles.input, error ? styles.inputError : null, style]}
      {...props}
    />
    {error ? <Text style={styles.error}>{error}</Text> : null}
  </View>
);

const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
  },
  label: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '600',
  },
  input: {
    minHeight: 56,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    color: palette.text,
    fontSize: 16,
  },
  inputError: {
    borderColor: palette.danger,
  },
  error: {
    color: palette.danger,
    fontSize: 13,
  },
});
