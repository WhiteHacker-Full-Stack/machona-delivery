import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { AnimatedScreen } from '../components/AnimatedScreen';
import { BackButton } from '../components/BackButton';
import { PhonePrefix } from '../components/PhonePrefix';
import { PrimaryButton } from '../components/PrimaryButton';
import { TextField } from '../components/TextField';
import { palette, radius, spacing } from '../constants/theme';
import { useBreakpoint } from '../lib/responsive';
import {
  formatPhoneInput,
  getValidationMessage,
  normalizePhone,
  registerSchema,
  stripCountryCode,
} from '../lib/validation';
import { RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Register'>;

export const RegisterScreen = ({ navigation, route }: Props) => {
  const { t } = useTranslation();
  const { isMobile } = useBreakpoint();
  const [phone, setPhone] = useState('+998 ');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (route.params?.phone) {
      setPhone(formatPhoneInput(route.params.phone));
    }
  }, [route.params?.phone]);

  const handleContinue = () => {
    const result = registerSchema.safeParse({
      phone,
      firstName,
      lastName,
    });

    if (!result.success) {
      const key = getValidationMessage(result.error);
      setError(key ? t(key) : t('errors.VALIDATION_ERROR'));
      return;
    }

    setError(null);
    navigation.navigate('Address', {
      phone: normalizePhone(phone),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
    });
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <View style={styles.topBar}>
          <BackButton onPress={() => navigation.goBack()} />
          <View>
            <Text style={styles.topBarTitle}>{t('auth.registerTitle')}</Text>
            <Text style={styles.topBarSubtitle}>{t('auth.registerSubtitle')}</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <AnimatedScreen style={styles.card}>
            <View style={[styles.nameRow, isMobile ? styles.nameRowMobile : null]}>
              <View style={styles.nameField}>
                <TextField
                  label={t('auth.firstName')}
                  placeholder={t('placeholders.firstName')}
                  value={firstName}
                  onChangeText={(value) => {
                    setFirstName(value);
                    setError(null);
                  }}
                />
              </View>
              <View style={styles.nameField}>
                <TextField
                  label={t('auth.lastName')}
                  placeholder={t('placeholders.lastName')}
                  value={lastName}
                  onChangeText={(value) => {
                    setLastName(value);
                    setError(null);
                  }}
                />
              </View>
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

            <PrimaryButton label={t('common.continue')} onPress={handleContinue} />
          </AnimatedScreen>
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  topBarTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '800',
  },
  topBarSubtitle: {
    color: palette.textMuted,
    fontSize: 13,
    marginTop: 2,
  },
  content: {
    flexGrow: 1,
    padding: spacing.xl,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 560,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    gap: spacing.lg,
    shadowColor: palette.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 18 },
    elevation: 4,
  },
  nameRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  nameRowMobile: {
    flexDirection: 'column',
  },
  nameField: {
    flex: 1,
  },
});
