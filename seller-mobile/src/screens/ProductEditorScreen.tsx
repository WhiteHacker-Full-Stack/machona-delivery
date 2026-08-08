import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { CategoryChip } from '../components/CategoryChip';
import { PrimaryButton } from '../components/PrimaryButton';
import { TextField } from '../components/TextField';
import { palette, radius, spacing } from '../constants/theme';
import { useSellerApp } from '../context/AppContext';
import { pickImageFromCamera, pickImageFromLibrary } from '../lib/image-picker';
import {
  getValidationMessage,
  MAX_IMAGE_SIZE_BYTES,
  sellerProductSchema,
} from '../lib/validation';
import { ApiRequestError, sellerApi } from '../services/api';
import { ProductUnit, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'ProductEditor'>;

const units: ProductUnit[] = ['kg', 'pcs', 'liter', 'gram'];

export const ProductEditorScreen = ({ navigation, route }: Props) => {
  const { t } = useTranslation();
  const { categories, locale, session } = useSellerApp();
  const [imageUrl, setImageUrl] = useState(route.params?.initialProduct?.imageUrl ?? '');
  const [name, setName] = useState(route.params?.initialProduct?.name ?? '');
  const [categoryId, setCategoryId] = useState(route.params?.initialProduct?.categoryId ?? '');
  const [price, setPrice] = useState(
    route.params?.initialProduct ? String(route.params.initialProduct.price) : '',
  );
  const [weight, setWeight] = useState(
    route.params?.initialProduct ? String(route.params.initialProduct.weight) : '',
  );
  const [unit, setUnit] = useState<ProductUnit>(
    route.params?.initialProduct?.unit ?? 'pcs',
  );
  const [description, setDescription] = useState(
    route.params?.initialProduct?.description ?? '',
  );
  const [isAvailable, setIsAvailable] = useState(
    route.params?.initialProduct?.isAvailable ?? true,
  );
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (route.params?.initialProduct) {
      setImageUrl(route.params.initialProduct.imageUrl);
      setName(route.params.initialProduct.name);
      setCategoryId(route.params.initialProduct.categoryId);
      setPrice(String(route.params.initialProduct.price));
      setWeight(String(route.params.initialProduct.weight));
      setUnit(route.params.initialProduct.unit);
      setDescription(route.params.initialProduct.description);
      setIsAvailable(route.params.initialProduct.isAvailable);
    }
  }, [route.params?.initialProduct]);

  const handlePickImage = async (source: 'camera' | 'gallery') => {
    const result =
      source === 'camera'
        ? await pickImageFromCamera()
        : await pickImageFromLibrary();

    if (result.canceled) {
      return;
    }

    const asset = result.assets[0];
    if (typeof asset.fileSize === 'number' && asset.fileSize > MAX_IMAGE_SIZE_BYTES) {
      setError(t('products.imageTooLarge'));
      return;
    }

    setImageUrl(asset.uri);
    setError(null);
  };

  const showImageOptions = () => {
    if (Platform.OS === 'web') {
      void handlePickImage('gallery');
      return;
    }

    Alert.alert(t('common.appName'), t('products.imageRequired'), [
      {
        text: t('products.takePhoto'),
        onPress: () => {
          void handlePickImage('camera');
        },
      },
      {
        text: t('products.pickFromGallery'),
        onPress: () => {
          void handlePickImage('gallery');
        },
      },
      {
        text: t('common.cancel'),
        style: 'cancel',
      },
    ]);
  };

  const handleSave = async () => {
    if (!session) {
      return;
    }

    const validation = sellerProductSchema.safeParse({
      imageUrl,
      name,
      categoryId,
      price,
      weight,
      unit,
      description,
      isAvailable,
    });

    if (!validation.success) {
      const key = getValidationMessage(validation.error);
      setError(key ? t(key) : t('errors.VALIDATION_ERROR'));
      return;
    }

    try {
      setSaving(true);
      if (route.params?.productId) {
        await sellerApi.updateProduct(
          route.params.productId,
          validation.data,
          locale,
          session.token,
        );
      } else {
        await sellerApi.createProduct(validation.data, locale, session.token);
      }
      Alert.alert(t('common.appName'), t('success.productSaved'));
      navigation.goBack();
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

  const handleDelete = async () => {
    if (!session || !route.params?.productId) {
      return;
    }

    try {
      setDeleting(true);
      await sellerApi.deleteProduct(route.params.productId, locale, session.token);
      Alert.alert(t('common.appName'), t('success.productDeleted'));
      navigation.goBack();
    } catch (requestError) {
      if (requestError instanceof ApiRequestError) {
        setError(t(`errors.${requestError.code}`));
        return;
      }

      setError(t('errors.UNKNOWN_ERROR'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.headerRow}>
            <Pressable onPress={() => navigation.goBack()} style={styles.backPill}>
              <Text style={styles.backText}>{t('common.back')}</Text>
            </Pressable>
          </View>

          <Text style={styles.title}>
            {route.params?.productId ? t('products.editProduct') : t('products.newProduct')}
          </Text>

          <View style={styles.card}>
            <Pressable onPress={showImageOptions} style={styles.imageUpload}>
              {imageUrl ? (
                <Image source={{ uri: imageUrl }} style={styles.productImage} />
              ) : (
                <Text style={styles.imagePlaceholder}>{t('products.imageRequired')}</Text>
              )}
            </Pressable>
            <View style={styles.imageActions}>
              <Pressable
                onPress={() => void handlePickImage('gallery')}
                style={[styles.imageActionButton, styles.imageActionPrimary]}
              >
                <Text style={styles.imageActionPrimaryText}>{t('products.pickFromGallery')}</Text>
              </Pressable>
              {Platform.OS !== 'web' ? (
                <Pressable
                  onPress={() => void handlePickImage('camera')}
                  style={styles.imageActionButton}
                >
                  <Text style={styles.imageActionText}>{t('products.takePhoto')}</Text>
                </Pressable>
              ) : null}
            </View>

            <TextField
              label={t('products.name')}
              placeholder={t('placeholders.productName')}
              value={name}
              onChangeText={(value) => {
                setName(value);
                setError(null);
              }}
              error={error}
            />

            <View style={styles.section}>
              <Text style={styles.fieldLabel}>{t('auth.category')}</Text>
              <View style={styles.chips}>
                {categories.map((category) => (
                  <CategoryChip
                    key={category.id}
                    label={category.name}
                    active={categoryId === category.id}
                    onPress={() => {
                      setCategoryId(category.id);
                      setError(null);
                    }}
                  />
                ))}
              </View>
            </View>

            <TextField
              label={t('products.price')}
              placeholder={t('placeholders.amount')}
              keyboardType="numeric"
              value={price}
              onChangeText={(value) => {
                setPrice(value.replace(/[^\d]/g, ''));
                setError(null);
              }}
            />
            <TextField
              label={t('products.weight')}
              placeholder={t('placeholders.productWeight')}
              keyboardType="numeric"
              value={weight}
              onChangeText={(value) => {
                setWeight(value.replace(/[^0-9.]/g, ''));
                setError(null);
              }}
            />

            <View style={styles.section}>
              <Text style={styles.fieldLabel}>{t('products.unit')}</Text>
              <View style={styles.chips}>
                {units.map((unitValue) => (
                  <CategoryChip
                    key={unitValue}
                    label={unitValue}
                    active={unit === unitValue}
                    onPress={() => {
                      setUnit(unitValue);
                      setError(null);
                    }}
                  />
                ))}
              </View>
            </View>

            <TextField
              label={t('products.description')}
              placeholder={t('placeholders.productDescription')}
              value={description}
              onChangeText={(value) => {
                setDescription(value);
                setError(null);
              }}
              multiline
              style={styles.multiline}
            />

            <View style={styles.toggleCard}>
              <Text style={styles.toggleTitle}>
                {isAvailable ? t('products.available') : t('products.unavailable')}
              </Text>
              <Switch
                value={isAvailable}
                onValueChange={setIsAvailable}
                trackColor={{ false: palette.border, true: palette.primarySoft }}
                thumbColor={isAvailable ? palette.primary : '#f4f4f5'}
              />
            </View>

            <PrimaryButton
              label={t('common.save')}
              onPress={() => void handleSave()}
              loading={saving}
            />
            {route.params?.productId ? (
              <PrimaryButton
                label={t('common.delete')}
                onPress={() => void handleDelete()}
                loading={deleting}
                variant="ghost"
              />
            ) : null}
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
    padding: spacing.xl,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  backPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
  },
  backText: {
    color: palette.primary,
    fontWeight: '700',
  },
  title: {
    color: palette.text,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
  },
  card: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    gap: spacing.md,
  },
  imageUpload: {
    height: 220,
    borderRadius: radius.xl,
    backgroundColor: palette.surfaceMuted,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  imageActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  imageActionButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    backgroundColor: palette.surfaceMuted,
  },
  imageActionPrimary: {
    backgroundColor: palette.primary,
    borderColor: palette.primary,
  },
  imageActionText: {
    color: palette.text,
    fontWeight: '700',
  },
  imageActionPrimaryText: {
    color: '#fff',
    fontWeight: '800',
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    color: palette.primaryDark,
    fontWeight: '700',
  },
  section: {
    gap: spacing.sm,
  },
  fieldLabel: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '600',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  multiline: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  toggleCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceMuted,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toggleTitle: {
    color: palette.text,
    fontSize: 17,
    fontWeight: '800',
  },
});
