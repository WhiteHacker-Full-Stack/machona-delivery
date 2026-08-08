import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { PrimaryButton } from '../components/PrimaryButton';
import { TextField } from '../components/TextField';
import { palette, radius, spacing } from '../constants/theme';
import { useSellerApp } from '../context/AppContext';
import { ApiRequestError } from '../services/api';
import { formatPhoneInput, getValidationMessage, loginSchema, normalizePhone } from '../lib/validation';
import { RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export const LoginScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const { locale, setLocale, login, authLoading } = useSellerApp();
  const [phone, setPhone] = useState('+998 ');
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    const result = loginSchema.safeParse({ phone });
    if (!result.success) {
      const key = getValidationMessage(result.error);
      setError(key ? t(key) : t('errors.VALIDATION_ERROR'));
      return;
    }

    try {
      setError(null);
      await login(normalizePhone(phone));
    } catch (requestError) {
      if (requestError instanceof ApiRequestError) {
        Alert.alert(t('common.appName'), t(`errors.${requestError.code}`));
        return;
      }

      Alert.alert(t('common.appName'), t('errors.UNKNOWN_ERROR'));
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <LanguageSwitcher value={locale} onChange={(language) => void setLocale(language)} />

          <View style={styles.hero}>
            <Text style={styles.badge}>{t('common.appName')}</Text>
            <Text style={styles.title}>{t('auth.title')}</Text>
            <Text style={styles.subtitle}>{t('auth.subtitle')}</Text>
          </View>

          <View style={styles.card}>
            <TextField
              label={t('auth.phone')}
              placeholder={t('placeholders.phone')}
              keyboardType="phone-pad"
              value={phone}
              onChangeText={(value) => {
                setPhone(formatPhoneInput(value));
                setError(null);
              }}
              error={error}
            />
            <PrimaryButton
              label={t('common.login')}
              onPress={() => void handleLogin()}
              loading={authLoading}
            />
            <Pressable onPress={() => navigation.navigate('Register')}>
              <Text style={styles.link}>{t('auth.noAccount')}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: palette.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    padding: spacing.xl,
    justifyContent: 'center',
    gap: spacing.xl,
  },
  hero: {
    gap: spacing.sm,
  },
  badge: {
    color: palette.primary,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 2,
  },
  title: {
    color: palette.text,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
  },
  subtitle: {
    color: palette.textMuted,
    fontSize: 16,
    lineHeight: 24,
  },
  card: {
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    gap: spacing.lg,
    shadowColor: palette.shadow,
    shadowOpacity: 0.24,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 18 },
    elevation: 4,
  },
  link: {
    color: palette.primary,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
});
