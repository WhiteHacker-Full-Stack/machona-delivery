import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { BackButton } from '../components/BackButton';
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
  registerSchema,
  stripCountryCode,
} from '../lib/validation';
import { ApiRequestError, userApi } from '../services/api';
import { RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Profile'>;

export const ProfileScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const { session, locale, setLocale, logout, syncAccount } = useAppContext();
  const { isDesktop, isTablet } = useBreakpoint();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState(session?.user.phone ?? '');
  const [firstName, setFirstName] = useState(session?.user.firstName ?? '');
  const [lastName, setLastName] = useState(session?.user.lastName ?? '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) {
      return;
    }

    setPhone(formatPhoneInput(session.user.phone));
    setFirstName(session.user.firstName);
    setLastName(session.user.lastName);
  }, [session]);

  useEffect(() => {
    const loadProfile = async () => {
      if (!session) {
        return;
      }

      try {
        setLoading(true);
        const response = await userApi.getMe(locale, session.token);
        await syncAccount(response);
      } catch {
        setError(t('errors.NETWORK_ERROR'));
      } finally {
        setLoading(false);
      }
    };

    void loadProfile();
  }, [locale, session, syncAccount, t]);

  const handleSave = async () => {
    if (!session) {
      return;
    }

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

    try {
      setSaving(true);
      const response = await userApi.updateMe(
        {
          phone,
          firstName,
          lastName,
        },
        locale,
        session.token,
      );
      await syncAccount(response);
      setEditing(false);
      setError(null);
      Alert.alert(t('common.appName'), t('success.profileUpdated'));
    } catch (requestError) {
      if (requestError instanceof ApiRequestError) {
        setError(t(`errors.${requestError.code}`));
        return;
      }

      setError(t('errors.UNKNOWN_ERROR'));
    } finally {
      setSaving(false);
    }
  };

  if (!session || loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const menuItems = [
    { label: t('profile.myAddresses'), meta: String(session.addresses.length), onPress: () => navigation.navigate('Addresses') },
    { label: t('profile.orderHistory'), meta: t('common.open'), onPress: () => navigation.navigate('OrderHistory') },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={[styles.content, isDesktop ? styles.contentDesktop : null]}>
        <View style={styles.headerRow}>
          <BackButton onPress={() => navigation.navigate('Home')} />
          <Text style={styles.screenTitle}>{t('profile.title')}</Text>
        </View>

        <View style={[styles.layout, !isDesktop && !isTablet ? styles.layoutColumn : styles.layoutRow]}>
          <View style={[styles.profileCard, isDesktop || isTablet ? styles.profileCardFixed : null]}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {session.user.firstName.slice(0, 1)}
                {session.user.lastName.slice(0, 1)}
              </Text>
            </View>
            <Text style={styles.heroName}>
              {session.user.firstName} {session.user.lastName}
            </Text>
            <Text style={styles.heroPhone}>{formatPhoneInput(session.user.phone)}</Text>
            <View style={styles.languageRow}>
              <LanguageSwitcher value={locale} onChange={(language) => void setLocale(language)} />
            </View>
            <PrimaryButton
              label={editing ? t('common.cancel') : t('common.edit')}
              onPress={() => {
                setEditing((currentEditing) => !currentEditing);
                setError(null);
              }}
              variant="ghost"
            />
          </View>

          <View style={styles.mainCol}>
            {editing ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{t('profile.editTitle')}</Text>
                <TextField
                  label={t('auth.firstName')}
                  value={firstName}
                  onChangeText={(value) => {
                    setFirstName(value);
                    setError(null);
                  }}
                  error={error}
                />
                <TextField
                  label={t('auth.lastName')}
                  value={lastName}
                  onChangeText={(value) => {
                    setLastName(value);
                    setError(null);
                  }}
                />
                <TextField
                  label={t('auth.phone')}
                  keyboardType="phone-pad"
                  prefix={<PhonePrefix />}
                  value={stripCountryCode(phone)}
                  onChangeText={(value) => {
                    setPhone(formatPhoneInput(value));
                    setError(null);
                  }}
                />
                <PrimaryButton
                  label={t('profile.saveProfile')}
                  onPress={() => void handleSave()}
                  loading={saving}
                />
              </View>
            ) : null}

            {menuItems.map((item) => (
              <Pressable key={item.label} onPress={item.onPress} style={styles.menuCard}>
                <View style={styles.menuDot} />
                <Text style={styles.menuTitle}>{item.label}</Text>
                <Text style={styles.menuMeta}>{item.meta}</Text>
              </Pressable>
            ))}

            {error && !editing ? <Text style={styles.error}>{error}</Text> : null}

            <PrimaryButton label={t('common.logout')} onPress={() => void logout()} variant="ghost" />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: palette.background,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: spacing.xl,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  contentDesktop: {
    maxWidth: 1000,
    width: '100%',
    alignSelf: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  screenTitle: {
    color: palette.text,
    fontSize: 22,
    fontWeight: '800',
  },
  layout: {
    gap: spacing.xl,
  },
  layoutColumn: {
    flexDirection: 'column',
  },
  layoutRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  profileCard: {
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: 'center',
    gap: spacing.sm,
  },
  profileCardFixed: {
    width: 280,
    flexShrink: 0,
  },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.primarySoft,
  },
  avatarText: {
    color: palette.primaryDark,
    fontSize: 24,
    fontWeight: '800',
  },
  heroName: {
    color: palette.text,
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  heroPhone: {
    color: palette.textMuted,
    fontSize: 14,
  },
  languageRow: {
    marginVertical: spacing.sm,
  },
  mainCol: {
    flex: 1,
    gap: spacing.md,
  },
  card: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    gap: spacing.md,
  },
  cardTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '800',
  },
  menuCard: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  menuDot: {
    width: 9,
    height: 9,
    borderRadius: 3,
    backgroundColor: palette.border,
  },
  menuTitle: {
    flex: 1,
    color: palette.text,
    fontSize: 16,
    fontWeight: '700',
  },
  menuMeta: {
    color: palette.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  error: {
    color: palette.danger,
    fontSize: 14,
  },
});
