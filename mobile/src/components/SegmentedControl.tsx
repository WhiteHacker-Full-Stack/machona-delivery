import { Pressable, StyleSheet, Text, View } from 'react-native';

import { palette, radius } from '../constants/theme';

export type SegmentOption<T extends string> = {
  label: string;
  value: T;
};

type SegmentedControlProps<T extends string> = {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
};

export const SegmentedControl = <T extends string>({
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) => (
  <View style={styles.container}>
    {options.map((option) => {
      const active = option.value === value;

      return (
        <Pressable
          key={option.value}
          onPress={() => onChange(option.value)}
          style={[styles.option, active ? styles.optionActive : null]}
        >
          <Text style={[styles.label, active ? styles.labelActive : null]}>{option.label}</Text>
        </Pressable>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: palette.surfaceMuted,
    borderRadius: radius.pill,
    padding: 3,
    alignSelf: 'flex-start',
  },
  option: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  optionActive: {
    backgroundColor: palette.primary,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: palette.textMuted,
  },
  labelActive: {
    color: palette.surface,
  },
});
