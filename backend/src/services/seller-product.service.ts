import { Prisma } from '@prisma/client';

import { prisma } from '../config/prisma';
import { ApiError } from '../utils/api-error';
import { SupportedLocale } from '../utils/locale';

type ProductPayload = {
  imageUrl: string;
  name: string;
  categoryId: string;
  price: number;
  weight: number;
  unit: ProductUnitValue;
  description?: string;
  isAvailable: boolean;
};

type ProductUnitValue = 'kg' | 'pcs' | 'liter' | 'gram';

type ProductRecord = {
  id: string;
  categoryId: string;
  name: string;
  price: number;
  imageUrl: string;
  weight: number;
  unit: ProductUnitValue;
  description: string;
  isAvailable: boolean;
  createdAt: Date;
};

const resolveCategoryName = (
  category: {
    nameUz: string;
    nameRu: string;
    nameEn: string;
  },
  locale: SupportedLocale,
) => {
  if (locale === 'ru') {
    return category.nameRu;
  }

  if (locale === 'en') {
    return category.nameEn;
  }

  return category.nameUz;
};

const getOwnedShop = async (ownerId: string) => {
  const shop = await prisma.shop.findFirst({
    where: { ownerId },
    select: {
      id: true,
    },
  });

  if (!shop) {
    throw new ApiError(404, 'SELLER_NOT_FOUND', 'Seller shop not found');
  }

  return shop;
};

const getOwnedProduct = async (ownerId: string, productId: string) => {
  const product = await prisma.product.findFirst({
    where: {
      id: productId,
      shop: {
        ownerId,
      },
    },
    include: {
      category: true,
    },
  });

  if (!product) {
    throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
  }

  return product;
};

const mapProduct = (
  product: ProductRecord,
) => ({
  id: product.id,
  categoryId: product.categoryId,
  name: product.name,
  price: product.price,
  imageUrl: product.imageUrl,
  weight: product.weight,
  unit: product.unit,
  description: product.description,
  isAvailable: product.isAvailable,
  createdAt: product.createdAt.toISOString(),
});

export const sellerProductService = {
  async listProducts(
    ownerId: string,
    locale: SupportedLocale,
    filters: {
      categoryId?: string;
      query?: string;
    },
  ) {
    const shop = await getOwnedShop(ownerId);

    const where: Prisma.ProductWhereInput = {
      shopId: shop.id,
      ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
      ...(filters.query?.trim()
        ? {
            name: {
              contains: filters.query.trim(),
              mode: 'insensitive',
            },
          }
        : {}),
    };

    const products = (await prisma.product.findMany({
      where,
      include: {
        category: true,
      },
      orderBy: [{ categoryId: 'asc' }, { createdAt: 'desc' }],
    } as any)) as unknown as Array<
      ProductRecord & {
        category: {
          nameUz: string;
          nameRu: string;
          nameEn: string;
        };
      }
    >;

    const grouped = products.reduce<
      Record<
        string,
        {
          categoryId: string;
          categoryName: string;
          count: number;
          products: ReturnType<typeof mapProduct>[];
        }
      >
    >((accumulator, product) => {
      if (!accumulator[product.categoryId]) {
        accumulator[product.categoryId] = {
          categoryId: product.categoryId,
          categoryName: resolveCategoryName(product.category, locale),
          count: 0,
          products: [],
        };
      }

      accumulator[product.categoryId].products.push(mapProduct(product));
      accumulator[product.categoryId].count += 1;
      return accumulator;
    }, {});

    return {
      shopId: shop.id,
      totalProducts: products.length,
      groups: Object.values(grouped),
    };
  },

  async createProduct(ownerId: string, payload: ProductPayload) {
    const shop = await getOwnedShop(ownerId);

    const category = await prisma.category.findUnique({
      where: { id: payload.categoryId },
      select: { id: true },
    });

    if (!category) {
      throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
    }

    const product = (await prisma.product.create({
      data: {
        shopId: shop.id,
        categoryId: payload.categoryId,
        name: payload.name.trim(),
        price: payload.price,
        imageUrl: payload.imageUrl.trim(),
        weight: payload.weight,
        unit: payload.unit,
        description: payload.description?.trim() ?? '',
        isAvailable: payload.isAvailable,
      },
      include: {
        category: true,
      },
    } as any)) as ProductRecord;

    return mapProduct(product);
  },

  async updateProduct(ownerId: string, productId: string, payload: ProductPayload) {
    await getOwnedProduct(ownerId, productId);

    const category = await prisma.category.findUnique({
      where: { id: payload.categoryId },
      select: { id: true },
    });

    if (!category) {
      throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
    }

    const product = (await prisma.product.update({
      where: { id: productId },
      data: {
        categoryId: payload.categoryId,
        name: payload.name.trim(),
        price: payload.price,
        imageUrl: payload.imageUrl.trim(),
        weight: payload.weight,
        unit: payload.unit,
        description: payload.description?.trim() ?? '',
        isAvailable: payload.isAvailable,
      },
      include: {
        category: true,
      },
    } as any)) as ProductRecord;

    return mapProduct(product);
  },

  async deleteProduct(ownerId: string, productId: string) {
    await getOwnedProduct(ownerId, productId);

    await prisma.product.delete({
      where: { id: productId },
    });

    return {
      success: true,
    };
  },

  async setAvailability(ownerId: string, productId: string, isAvailable: boolean) {
    await getOwnedProduct(ownerId, productId);

    const product = (await prisma.product.update({
      where: { id: productId },
      data: { isAvailable },
      include: {
        category: true,
      },
    } as any)) as ProductRecord;

    return mapProduct(product);
  },

  async bulkSetAvailability(ownerId: string, productIds: string[], isAvailable: boolean) {
    const shop = await getOwnedShop(ownerId);

    const matched = await prisma.product.findMany({
      where: {
        id: {
          in: productIds,
        },
        shopId: shop.id,
      },
      select: {
        id: true,
      },
    });

    if (matched.length !== productIds.length) {
      throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'One or more products were not found');
    }

    await prisma.product.updateMany({
      where: {
        id: {
          in: productIds,
        },
        shopId: shop.id,
      },
      data: {
        isAvailable,
      },
    });

    return {
      success: true,
      updatedCount: productIds.length,
    };
  },

  async bulkDelete(ownerId: string, productIds: string[]) {
    const shop = await getOwnedShop(ownerId);

    const matched = await prisma.product.findMany({
      where: {
        id: {
          in: productIds,
        },
        shopId: shop.id,
      },
      select: {
        id: true,
      },
    });

    if (matched.length !== productIds.length) {
      throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'One or more products were not found');
    }

    await prisma.product.deleteMany({
      where: {
        id: {
          in: productIds,
        },
        shopId: shop.id,
      },
    });

    return {
      success: true,
      deletedCount: productIds.length,
    };
  },
};
