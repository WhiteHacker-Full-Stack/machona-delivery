import { Pressable, StyleSheet, Text, View } from 'react-native';

import { palette, radius } from '../constants/theme';
import { Locale } from '../types';

type LanguageSwitcherProps = {
  value: Locale;
  onChange: (language: Locale) => void;
};

const languages: { label: string; value: Locale }[] = [
  { label: "O'Z", value: 'uz' },
  { label: 'RU', value: 'ru' },
  { label: 'EN', value: 'en' },
];

export const LanguageSwitcher = ({ value, onChange }: LanguageSwitcherProps) => {
  return (
    <View style={styles.container}>
      {languages.map((language) => {
        const active = language.value === value;

        return (
          <Pressable
            key={language.value}
            onPress={() => onChange(language.value)}
            style={[styles.button, active && styles.buttonActive]}
          >
            <Text style={[styles.text, active && styles.textActive]}>{language.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignSelf: 'flex-start',
    gap: 4,
  },
  button: {
    minWidth: 54,
    height: 38,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonActive: {
    backgroundColor: palette.primary,
  },
  text: {
    color: palette.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  textActive: {
    color: palette.surface,
  },
});
