import { Prisma } from '@prisma/client';

import { prisma } from '../config/prisma';
import { ApiError } from '../utils/api-error';
import { calculateDeliveryFee } from '../utils/delivery';
import { calculateDistanceMeters } from '../utils/distance';
import { SupportedLocale } from '../utils/locale';

type CatalogCategory = {
  nameUz: string;
  nameRu: string;
  nameEn: string;
};

type CatalogProductRecord = {
  id: string;
  shopId: string;
  name: string;
  price: number;
  imageUrl: string;
  categoryId: string;
  weight: number;
  unit: string;
  description: string;
};

type CatalogShopRecord = {
  id: string;
  name: string;
  addressText: string;
  latitude: number;
  longitude: number;
  rating: number;
  isOnline: boolean;
  categoryId: string;
  imageUrl: string | null;
  category: CatalogCategory;
  products: CatalogProductRecord[];
};

type SearchProductRecord = CatalogProductRecord & {
  category: CatalogCategory;
  shop: CatalogShopRecord;
};

type CatalogShopDetailsRecord = Omit<CatalogShopRecord, 'products'> & {
  products: Array<
    CatalogProductRecord & {
      category: CatalogCategory;
    }
  >;
};

const resolveCategoryName = (category: CatalogCategory, locale: SupportedLocale) => {
  if (locale === 'ru') {
    return category.nameRu;
  }

  if (locale === 'en') {
    return category.nameEn;
  }

  return category.nameUz;
};

const mapProduct = (
  product: CatalogProductRecord,
  categoryName?: string,
) => ({
  id: product.id,
  shopId: product.shopId,
  name: product.name,
  price: product.price,
  imageUrl: product.imageUrl,
  categoryId: product.categoryId,
  categoryName,
  weight: product.weight,
  unit: product.unit,
  description: product.description,
});

export const catalogService = {
  async getCategories(locale: SupportedLocale) {
    const categories = await prisma.category.findMany({
      orderBy: { nameUz: 'asc' },
    });

    return categories.map((category) => ({
      id: category.id,
      name: resolveCategoryName(category, locale),
    }));
  },

  async getNearbyShops(
    input: {
      latitude: number;
      longitude: number;
      radiusMeters: number;
      categoryId?: string;
    },
    locale: SupportedLocale,
  ) {
    const where: Prisma.ShopWhereInput = {
      isOnline: true,
      ...(input.categoryId ? { categoryId: input.categoryId } : {}),
    };

    const shops = (await prisma.shop.findMany({
      where,
      include: {
        category: true,
        products: {
          where: {
            isAvailable: true,
          },
          take: 1,
          orderBy: { id: 'asc' },
        },
      },
    } as any)) as unknown as CatalogShopRecord[];

    return shops
      .map((shop) => {
        const distanceMeters = calculateDistanceMeters(
          input.latitude,
          input.longitude,
          shop.latitude,
          shop.longitude,
        );

        return {
          id: shop.id,
          name: shop.name,
          addressText: shop.addressText,
          latitude: shop.latitude,
          longitude: shop.longitude,
          rating: shop.rating,
          isOnline: shop.isOnline,
          categoryId: shop.categoryId,
          categoryName: resolveCategoryName(shop.category, locale),
          imageUrl: shop.imageUrl ?? shop.products[0]?.imageUrl ?? null,
          distanceMeters,
          deliveryFee: calculateDeliveryFee(distanceMeters),
        };
      })
      .filter((shop) => shop.distanceMeters <= input.radiusMeters)
      .sort((left, right) => left.distanceMeters - right.distanceMeters);
  },

  async searchProducts(
    input: {
      query: string;
      latitude?: number;
      longitude?: number;
      categoryId?: string;
    },
    locale: SupportedLocale,
  ) {
    if (!input.query.trim()) {
      return [];
    }

    const products = (await prisma.product.findMany({
      where: {
        name: {
          contains: input.query.trim(),
          mode: 'insensitive',
        },
        ...(input.categoryId ? { categoryId: input.categoryId } : {}),
        shop: {
          isOnline: true,
        },
        isAvailable: true,
      },
      include: {
        category: true,
        shop: {
          include: {
            products: {
              where: {
                isAvailable: true,
              },
              take: 1,
              orderBy: { id: 'asc' },
            },
          },
        },
      },
      take: 24,
    } as any)) as unknown as SearchProductRecord[];

    return products
      .map((product) => {
        const distanceMeters =
          typeof input.latitude === 'number' && typeof input.longitude === 'number'
            ? calculateDistanceMeters(
                input.latitude,
                input.longitude,
                product.shop.latitude,
                product.shop.longitude,
              )
            : null;

        return {
          ...mapProduct(product, resolveCategoryName(product.category, locale)),
          shop: {
            id: product.shop.id,
            name: product.shop.name,
            addressText: product.shop.addressText,
            rating: product.shop.rating,
            imageUrl: product.shop.imageUrl ?? product.shop.products[0]?.imageUrl ?? product.imageUrl,
          },
          distanceMeters,
          deliveryFee: distanceMeters !== null ? calculateDeliveryFee(distanceMeters) : null,
        };
      })
      .sort(
        (left, right) =>
          (left.distanceMeters ?? Number.MAX_SAFE_INTEGER) -
          (right.distanceMeters ?? Number.MAX_SAFE_INTEGER),
      );
  },

  async getShopDetails(
    input: {
      shopId: string;
      latitude?: number;
      longitude?: number;
    },
    locale: SupportedLocale,
  ) {
    const shop = (await prisma.shop.findUnique({
      where: { id: input.shopId },
      include: {
        category: true,
        products: {
          where: {
            isAvailable: true,
          },
          include: {
            category: true,
          },
          orderBy: [{ categoryId: 'asc' }, { name: 'asc' }],
        },
      },
    } as any)) as unknown as CatalogShopDetailsRecord | null;

    if (!shop || !shop.isOnline) {
      throw new ApiError(404, 'SHOP_NOT_FOUND', 'Shop not found');
    }

    const distanceMeters =
      typeof input.latitude === 'number' && typeof input.longitude === 'number'
        ? calculateDistanceMeters(
            input.latitude,
            input.longitude,
            shop.latitude,
            shop.longitude,
          )
        : null;

    const groupedProducts = shop.products.reduce<
      Record<
        string,
        {
          categoryId: string;
          categoryName: string;
          products: ReturnType<typeof mapProduct>[];
        }
      >
    >((accumulator, product) => {
      if (!accumulator[product.categoryId]) {
        accumulator[product.categoryId] = {
          categoryId: product.categoryId,
          categoryName: resolveCategoryName(product.category, locale),
          products: [],
        };
      }

      accumulator[product.categoryId].products.push(
        mapProduct(product, resolveCategoryName(product.category, locale)),
      );

      return accumulator;
    }, {});

    return {
      id: shop.id,
      name: shop.name,
      addressText: shop.addressText,
      latitude: shop.latitude,
      longitude: shop.longitude,
      rating: shop.rating,
      categoryId: shop.categoryId,
      categoryName: resolveCategoryName(shop.category, locale),
      imageUrl: shop.imageUrl ?? shop.products[0]?.imageUrl ?? null,
      distanceMeters,
      deliveryFee: distanceMeters !== null ? calculateDeliveryFee(distanceMeters) : null,
      productGroups: Object.values(groupedProducts),
    };
  },
};
