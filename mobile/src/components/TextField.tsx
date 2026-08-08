import { ReactNode } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';

import { palette, radius, spacing } from '../constants/theme';

type TextFieldProps = TextInputProps & {
  label: string;
  error?: string | null;
  prefix?: ReactNode;
};

export const TextField = ({ label, error, prefix, style, ...props }: TextFieldProps) => {
  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      {prefix ? (
        <View style={[styles.prefixRow, error ? styles.inputError : null]}>
          {prefix}
          <View style={styles.divider} />
          <TextInput
            placeholderTextColor={palette.textMuted}
            style={[styles.prefixInput, style]}
            {...props}
          />
        </View>
      ) : (
        <TextInput
          placeholderTextColor={palette.textMuted}
          style={[styles.input, error ? styles.inputError : null, style]}
          {...props}
        />
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
  },
  label: {
    color: palette.text,
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    minHeight: 56,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1.5,
    borderColor: palette.border,
    backgroundColor: palette.background,
    color: palette.text,
    fontSize: 16,
    outlineWidth: 0,
  },
  inputError: {
    borderColor: palette.danger,
  },
  prefixRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 56,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1.5,
    borderColor: palette.border,
    backgroundColor: palette.background,
  },
  divider: {
    width: 1,
    height: 22,
    backgroundColor: palette.border,
  },
  prefixInput: {
    flex: 1,
    fontSize: 16,
    color: palette.text,
    paddingVertical: 0,
    outlineWidth: 0,
  },
  error: {
    color: palette.danger,
    fontSize: 13,
  },
});
