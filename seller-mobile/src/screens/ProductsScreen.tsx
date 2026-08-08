import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useIsFocused } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { CategoryChip } from '../components/CategoryChip';
import { PrimaryButton } from '../components/PrimaryButton';
import { palette, radius, spacing } from '../constants/theme';
import { useSellerApp } from '../context/AppContext';
import { ApiRequestError, sellerApi } from '../services/api';
import { RootStackParamList, SellerProductGroup } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Products'>;

const formatPrice = (value: number) =>
  new Intl.NumberFormat('uz-UZ').format(value).replaceAll(',', ' ') + " so'm";

export const ProductsScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const { session, categories, locale } = useSellerApp();
  const isFocused = useIsFocused();
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>(undefined);
  const [query, setQuery] = useState('');
  const [groups, setGroups] = useState<SellerProductGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    const loadProducts = async () => {
      if (!session || !isFocused) {
        return;
      }

      try {
        setLoading(true);
        const response = await sellerApi.listProducts(
          {
            categoryId: selectedCategoryId,
            query,
          },
          locale,
          session.token,
        );
        setGroups(response.groups);
        setError(null);
      } catch (requestError) {
        if (requestError instanceof ApiRequestError) {
          setError(t(`errors.${requestError.code}`));
          return;
        }

        setError(t('errors.UNKNOWN_ERROR'));
      } finally {
        setLoading(false);
      }
    };

    void loadProducts();
  }, [isFocused, locale, query, selectedCategoryId, session, t]);

  const toggleSelected = (productId: string) => {
    setSelectedIds((currentIds) =>
      currentIds.includes(productId)
        ? currentIds.filter((id) => id !== productId)
        : [...currentIds, productId],
    );
  };

  const handleToggleAvailability = async (productId: string, isAvailable: boolean) => {
    if (!session) {
      return;
    }

    try {
      await sellerApi.setProductAvailability(productId, isAvailable, locale, session.token);
      setGroups((currentGroups) =>
        currentGroups.map((group) => ({
          ...group,
          products: group.products.map((product) =>
            product.id === productId ? { ...product, isAvailable } : product,
          ),
        })),
      );
    } catch {
      Alert.alert(t('common.appName'), t('errors.UNKNOWN_ERROR'));
    }
  };

  const handleBulkUnavailable = async () => {
    if (!session || !selectedIds.length) {
      return;
    }

    try {
      await sellerApi.bulkSetAvailability(selectedIds, false, locale, session.token);
      setSelectedIds([]);
      setGroups((currentGroups) =>
        currentGroups.map((group) => ({
          ...group,
          products: group.products.map((product) =>
            selectedIds.includes(product.id)
              ? { ...product, isAvailable: false }
              : product,
          ),
        })),
      );
      Alert.alert(t('common.appName'), t('success.bulkUpdated'));
    } catch (requestError) {
      if (requestError instanceof ApiRequestError) {
        Alert.alert(t('common.appName'), t(`errors.${requestError.code}`));
        return;
      }

      Alert.alert(t('common.appName'), t('errors.UNKNOWN_ERROR'));
    }
  };

  const handleBulkDelete = async () => {
    if (!session || !selectedIds.length) {
      return;
    }

    try {
      await sellerApi.bulkDeleteProducts(selectedIds, locale, session.token);
      setGroups((currentGroups) =>
        currentGroups
          .map((group) => ({
            ...group,
            products: group.products.filter((product) => !selectedIds.includes(product.id)),
          }))
          .filter((group) => group.products.length > 0)
          .map((group) => ({
            ...group,
            count: group.products.length,
          })),
      );
      setSelectedIds([]);
      Alert.alert(t('common.appName'), t('success.productDeleted'));
    } catch (requestError) {
      if (requestError instanceof ApiRequestError) {
        Alert.alert(t('common.appName'), t(`errors.${requestError.code}`));
        return;
      }

      Alert.alert(t('common.appName'), t('errors.UNKNOWN_ERROR'));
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

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.headerRow}>
            <Pressable onPress={() => navigation.goBack()} style={styles.backPill}>
              <Text style={styles.backText}>{t('common.back')}</Text>
            </Pressable>
            <Pressable
              onPress={() => navigation.navigate('ProductEditor')}
              style={styles.addPill}
            >
              <Text style={styles.addPillText}>＋</Text>
            </Pressable>
          </View>

          <Text style={styles.title}>{t('products.title')}</Text>
          <Text style={styles.subtitle}>{t('products.subtitle')}</Text>

          <TextInput
            placeholder={t('products.searchPlaceholder')}
            placeholderTextColor={palette.textMuted}
            value={query}
            onChangeText={setQuery}
            style={styles.searchInput}
          />

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <CategoryChip
              label={t('products.allCategories')}
              active={!selectedCategoryId}
              onPress={() => setSelectedCategoryId(undefined)}
            />
            {categories.map((category) => (
              <CategoryChip
                key={category.id}
                label={category.name}
                active={selectedCategoryId === category.id}
                onPress={() => setSelectedCategoryId(category.id)}
              />
            ))}
          </ScrollView>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {selectedIds.length ? (
            <View style={styles.bulkCard}>
              <Text style={styles.bulkTitle}>
                {t('products.bulkSelected', { count: selectedIds.length })}
              </Text>
              <PrimaryButton
                label={t('products.bulkMarkUnavailable')}
                onPress={() => void handleBulkUnavailable()}
                variant="ghost"
              />
              <PrimaryButton
                label={t('products.bulkDelete')}
                onPress={() => void handleBulkDelete()}
                variant="ghost"
              />
              <PrimaryButton
                label={t('common.cancel')}
                onPress={() => setSelectedIds([])}
                variant="ghost"
              />
            </View>
          ) : null}

          {groups.length ? (
            groups.map((group) => (
              <View key={group.categoryId} style={styles.group}>
                <View style={styles.groupHeader}>
                  <Text style={styles.groupTitle}>{group.categoryName}</Text>
                  <Text style={styles.groupMeta}>
                    {t('products.groupedCount', { count: group.count })}
                  </Text>
                </View>

                <View style={styles.productsList}>
                  {group.products.map((product) => {
                    const selected = selectedIds.includes(product.id);

                    return (
                      <Pressable
                        key={product.id}
                        onLongPress={() => toggleSelected(product.id)}
                        onPress={() => {
                          if (selectedIds.length) {
                            toggleSelected(product.id);
                            return;
                          }

                          navigation.navigate('ProductEditor', {
                            productId: product.id,
                            initialProduct: product,
                          });
                        }}
                        style={[styles.productCard, selected ? styles.productCardSelected : null]}
                      >
                        <Image source={{ uri: product.imageUrl }} style={styles.productImage} />
                        <View style={styles.productContent}>
                          <View style={styles.productTopRow}>
                            <View style={styles.productMeta}>
                              <Text style={styles.productName}>{product.name}</Text>
                              <Text style={styles.productPrice}>{formatPrice(product.price)}</Text>
                              <Text style={styles.productWeight}>
                                {product.weight} {product.unit}
                              </Text>
                            </View>
                            <View style={styles.switchWrap}>
                              <Switch
                                value={product.isAvailable}
                                onValueChange={(value) =>
                                  void handleToggleAvailability(product.id, value)
                                }
                                trackColor={{ false: palette.border, true: palette.primarySoft }}
                                thumbColor={product.isAvailable ? palette.primary : '#f4f4f5'}
                              />
                              <Text style={styles.availabilityText}>
                                {product.isAvailable
                                  ? t('products.available')
                                  : t('products.unavailable')}
                              </Text>
                            </View>
                          </View>
                          {selected ? <Text style={styles.selectedLabel}>✓</Text> : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>{t('products.empty')}</Text>
              <View style={styles.emptyAction}>
                <PrimaryButton
                  label={t('products.addProduct')}
                  onPress={() => navigation.navigate('ProductEditor')}
                />
              </View>
            </View>
          )}
        </ScrollView>
      </View>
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  addPill: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.primary,
  },
  addPillText: {
    color: palette.surface,
    fontSize: 24,
    lineHeight: 24,
    fontWeight: '800',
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
  searchInput: {
    minHeight: 56,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    color: palette.text,
    fontSize: 16,
  },
  error: {
    color: palette.danger,
    fontSize: 14,
  },
  bulkCard: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: palette.primarySoft,
    gap: spacing.sm,
  },
  bulkTitle: {
    color: palette.primaryDark,
    fontSize: 16,
    fontWeight: '800',
  },
  group: {
    gap: spacing.md,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  groupTitle: {
    color: palette.text,
    fontSize: 22,
    fontWeight: '800',
  },
  groupMeta: {
    color: palette.textMuted,
    fontSize: 13,
  },
  productsList: {
    gap: spacing.md,
  },
  productCard: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  productCardSelected: {
    borderColor: palette.primary,
    backgroundColor: palette.surfaceMuted,
  },
  productImage: {
    width: 88,
    height: 88,
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceMuted,
  },
  productContent: {
    flex: 1,
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  productTopRow: {
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  productMeta: {
    flex: 1,
    gap: 6,
  },
  productName: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '800',
  },
  productPrice: {
    color: palette.primaryDark,
    fontSize: 16,
    fontWeight: '800',
  },
  productWeight: {
    color: palette.textMuted,
    fontSize: 14,
  },
  switchWrap: {
    alignItems: 'flex-end',
    gap: 6,
  },
  availabilityText: {
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  selectedLabel: {
    color: palette.primaryDark,
    fontSize: 18,
    fontWeight: '800',
  },
  emptyCard: {
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    gap: spacing.lg,
  },
  emptyText: {
    color: palette.textMuted,
    fontSize: 15,
  },
  emptyAction: {
    width: '100%',
  },
});
