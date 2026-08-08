import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { PrimaryButton } from '../components/PrimaryButton';
import { TextField } from '../components/TextField';
import { palette, radius, spacing } from '../constants/theme';
import { useCourierApp } from '../context/AppContext';
import {
  courierRegisterSchema,
  formatPhoneInput,
  getValidationMessage,
} from '../lib/validation';
import { ApiRequestError } from '../services/api';
import { RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Register'>;

export const RegisterScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const { register, authLoading } = useCourierApp();
  const [phone, setPhone] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleRegister = async () => {
    const validation = courierRegisterSchema.safeParse({
      phone,
      firstName,
      lastName,
    });

    if (!validation.success) {
      const key = getValidationMessage(validation.error);
      setError(key ? t(key) : t('errors.VALIDATION_ERROR'));
      return;
    }

    try {
      setError(null);
      await register(validation.data);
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
          <Text style={styles.title}>{t('auth.registerTitle')}</Text>
          <Text style={styles.subtitle}>{t('auth.registerSubtitle')}</Text>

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
            <TextField
              label={t('auth.firstName')}
              placeholder={t('placeholders.firstName')}
              value={firstName}
              onChangeText={(value) => {
                setFirstName(value);
                setError(null);
              }}
            />
            <TextField
              label={t('auth.lastName')}
              placeholder={t('placeholders.lastName')}
              value={lastName}
              onChangeText={(value) => {
                setLastName(value);
                setError(null);
              }}
            />
            <PrimaryButton
              label={t('common.register')}
              onPress={() => void handleRegister()}
              loading={authLoading}
            />
            <PrimaryButton
              label={t('common.back')}
              onPress={() => navigation.goBack()}
              variant="ghost"
            />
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
    gap: spacing.lg,
  },
  title: {
    color: palette.text,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
  },
  subtitle: {
    color: palette.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  card: {
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    gap: spacing.lg,
  },
});
