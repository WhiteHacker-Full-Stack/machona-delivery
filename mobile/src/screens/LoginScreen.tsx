import { LinearGradient } from 'expo-linear-gradient';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import {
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
import { PhonePrefix } from '../components/PhonePrefix';
import { PrimaryButton } from '../components/PrimaryButton';
import { TextField } from '../components/TextField';
import { palette, radius, spacing } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { useBreakpoint } from '../lib/responsive';
import {
  formatPhoneInput,
  getValidationMessage,
  loginSchema,
  normalizePhone,
  stripCountryCode,
} from '../lib/validation';
import { ApiRequestError } from '../services/api';
import { RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export const LoginScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const { locale, setLocale, login, authLoading } = useAppContext();
  const { isDesktop, isTablet } = useBreakpoint();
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
        setError(t(`errors.${requestError.code}`));
        return;
      }

      setError(t('errors.UNKNOWN_ERROR'));
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={isDesktop ? [] : ['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <View style={[styles.split, isDesktop ? styles.splitRow : styles.splitColumn]}>
          {isDesktop ? (
            <LinearGradient
              colors={[palette.primary, palette.primaryDark]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.brandPanel}
            >
              <View style={styles.brandBadge}>
                <View style={styles.brandDot} />
                <Text style={styles.brandBadgeText}>MACHONA</Text>
              </View>
              <View>
                <Text style={styles.brandTitle}>{t('auth.title')}</Text>
                <Text style={styles.brandSubtitle}>{t('auth.subtitle')}</Text>
              </View>
              <View style={styles.statsRow}>
                <View>
                  <Text style={styles.statValue}>2,400+</Text>
                  <Text style={styles.statLabel}>{t('home.nearbyShops')}</Text>
                </View>
                <View>
                  <Text style={styles.statValue}>40 daq</Text>
                  <Text style={styles.statLabel}>{t('home.estimatedDelivery')}</Text>
                </View>
              </View>
            </LinearGradient>
          ) : null}

          <ScrollView
            contentContainerStyle={[
              styles.formScroll,
              { paddingHorizontal: isTablet ? spacing.xxl : spacing.xl },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.formInner}>
              {!isDesktop ? (
                <View style={styles.logoRow}>
                  <View style={styles.logoBadge}>
                    <View style={styles.logoBadgeInner} />
                  </View>
                  <Text style={styles.logoText}>{t('common.appName')}</Text>
                </View>
              ) : null}

              <LanguageSwitcher value={locale} onChange={setLocale} />

              <View style={styles.heading}>
                <Text style={styles.title}>{t('auth.welcome')}</Text>
                <Text style={styles.subtitle}>{t('auth.subtitle')}</Text>
              </View>

              <TextField
                label={t('auth.phone')}
                placeholder="90 123 45 67"
                keyboardType="phone-pad"
                prefix={<PhonePrefix />}
                value={stripCountryCode(phone)}
                onChangeText={(value) => {
                  setPhone(formatPhoneInput(value));
                  setError(null);
                }}
                error={error}
              />

              <PrimaryButton label={t('auth.login')} onPress={handleLogin} loading={authLoading} />

              <Pressable
                onPress={() => navigation.navigate('Register', { phone: normalizePhone(phone) })}
                style={styles.registerLink}
              >
                <Text style={styles.registerLinkText}>{t('auth.register')}</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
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
  split: {
    flex: 1,
  },
  splitRow: {
    flexDirection: 'row',
  },
  splitColumn: {
    flexDirection: 'column',
  },
  brandPanel: {
    flex: 1.1,
    justifyContent: 'space-between',
    padding: 64,
  },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  brandDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fff',
  },
  brandBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  brandTitle: {
    color: '#fff',
    fontSize: 38,
    lineHeight: 46,
    fontWeight: '800',
    letterSpacing: -0.5,
    maxWidth: 440,
  },
  brandSubtitle: {
    color: palette.primarySoft,
    fontSize: 16,
    lineHeight: 24,
    marginTop: 16,
    maxWidth: 380,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 32,
  },
  statValue: {
    color: '#fff',
    fontSize: 26,
    fontWeight: '800',
  },
  statLabel: {
    color: palette.primarySoft,
    fontSize: 13,
    marginTop: 2,
  },
  formScroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
  },
  formInner: {
    width: '100%',
    maxWidth: 400,
    gap: spacing.lg,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  logoBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoBadgeInner: {
    width: 14,
    height: 14,
    borderRadius: 4,
    backgroundColor: '#fff',
  },
  logoText: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  heading: {
    gap: 6,
  },
  title: {
    color: palette.text,
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  subtitle: {
    color: palette.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  registerLink: {
    alignSelf: 'center',
    paddingVertical: spacing.sm,
  },
  registerLinkText: {
    color: palette.primary,
    fontSize: 14,
    fontWeight: '700',
  },
});
