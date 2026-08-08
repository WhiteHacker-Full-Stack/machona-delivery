import { BalanceTopupStatus, Shop, ShopBalance, User } from '@prisma/client';

import { prisma } from '../config/prisma';
import { ApiError } from '../utils/api-error';
import { signAuthToken } from '../utils/jwt';
import { normalizePhone } from '../utils/phone';
import { broadcastAdminRefresh } from './realtime.service';

type SellerRegisterInput = {
  phone: string;
  firstName: string;
  lastName: string;
  shopName: string;
  categoryId: string;
  addressText: string;
  latitude: number;
  longitude: number;
};

type SellerProfileInput = {
  shopName: string;
  categoryId: string;
  addressText: string;
  latitude: number;
  longitude: number;
  imageUrl?: string | null;
  isOnline: boolean;
};

type CreateTopupInput = {
  paymentMethod: string;
  receiptUrl: string;
  amount?: number;
};

const mapOwner = (owner: User) => ({
  id: owner.id,
  phone: owner.phone,
  firstName: owner.firstName,
  lastName: owner.lastName,
  createdAt: owner.createdAt.toISOString(),
});

const mapBalance = (balance: ShopBalance) => ({
  id: balance.id,
  totalEarned: balance.totalEarned,
  balance: balance.balance,
  updatedAt: balance.updatedAt.toISOString(),
});

const mapShop = (
  shop: Shop & {
    category: {
      id: string;
      nameUz: string;
      nameRu: string;
      nameEn: string;
    };
  },
) => ({
  id: shop.id,
  name: shop.name,
  categoryId: shop.categoryId,
  category: {
    id: shop.category.id,
    nameUz: shop.category.nameUz,
    nameRu: shop.category.nameRu,
    nameEn: shop.category.nameEn,
  },
  latitude: shop.latitude,
  longitude: shop.longitude,
  addressText: shop.addressText,
  imageUrl: shop.imageUrl,
  isOnline: shop.isOnline,
  isBlocked: shop.isBlocked,
  blockReason: shop.blockReason,
  rating: shop.rating,
  createdAt: shop.createdAt.toISOString(),
});

const buildSellerSnapshot = async (ownerId: string) => {
  const owner = await prisma.user.findUnique({
    where: { id: ownerId },
    include: {
      shopsOwned: {
        include: {
          category: true,
          balance: true,
          topups: {
            orderBy: {
              createdAt: 'desc',
            },
            take: 20,
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
        take: 1,
      },
    },
  });

  if (!owner || owner.shopsOwned.length === 0) {
    throw new ApiError(404, 'SELLER_NOT_FOUND', 'Seller account not found');
  }

  const shop = owner.shopsOwned[0];

  const balance =
    shop.balance ??
    (await prisma.shopBalance.create({
      data: {
        shopId: shop.id,
        totalEarned: 0,
        balance: 0,
      },
    }));

  return {
    owner: mapOwner(owner),
    shop: mapShop(shop),
    balance: mapBalance(balance),
    topups: shop.topups.map((topup) => ({
      id: topup.id,
      amount: topup.amount,
      receiptUrl: topup.receiptUrl,
      status: topup.status,
      createdAt: topup.createdAt.toISOString(),
    })),
  };
};

export const sellerService = {
  async register(input: SellerRegisterInput) {
    const phone = normalizePhone(input.phone);

    const category = await prisma.category.findUnique({
      where: { id: input.categoryId },
      select: { id: true },
    });

    if (!category) {
      throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
    }

    const existingUser = await prisma.user.findUnique({
      where: { phone },
      include: {
        shopsOwned: {
          take: 1,
        },
      },
    });

    if (existingUser?.shopsOwned.length) {
      throw new ApiError(409, 'SHOP_ALREADY_EXISTS', 'Seller already has a shop');
    }

    const owner = await prisma.$transaction(async (transaction) => {
      const user =
        existingUser ??
        (await transaction.user.create({
          data: {
            phone,
            firstName: input.firstName.trim(),
            lastName: input.lastName.trim(),
          },
        }));

      if (existingUser) {
        await transaction.user.update({
          where: { id: existingUser.id },
          data: {
            firstName: input.firstName.trim(),
            lastName: input.lastName.trim(),
          },
        });
      }

      const shop = await transaction.shop.create({
        data: {
          ownerId: user.id,
          name: input.shopName.trim(),
          categoryId: input.categoryId,
          latitude: input.latitude,
          longitude: input.longitude,
          addressText: input.addressText.trim(),
          // New shops should be discoverable right away during local testing.
          isOnline: true,
        },
      });

      await transaction.shopBalance.create({
        data: {
          shopId: shop.id,
          totalEarned: 0,
          balance: 0,
        },
      });

      return user;
    });

    const snapshot = await buildSellerSnapshot(owner.id);
    broadcastAdminRefresh({
      kind: 'shop_registered',
      shopId: snapshot.shop.id,
      at: new Date().toISOString(),
    });

    return {
      token: signAuthToken({ userId: owner.id, phone }),
      ...snapshot,
    };
  },

  async login(phoneInput: string) {
    const phone = normalizePhone(phoneInput);

    const owner = await prisma.user.findUnique({
      where: { phone },
      select: {
        id: true,
        phone: true,
      },
    });

    if (!owner) {
      throw new ApiError(404, 'SELLER_NOT_FOUND', 'Seller account not found');
    }

    let snapshot = await buildSellerSnapshot(owner.id);

    if (!snapshot.shop.isBlocked && !snapshot.shop.isOnline) {
      await prisma.shop.update({
        where: { id: snapshot.shop.id },
        data: { isOnline: true },
      });

      broadcastAdminRefresh({
        kind: 'shop_profile_updated',
        shopId: snapshot.shop.id,
        isOnline: true,
        at: new Date().toISOString(),
      });

      snapshot = await buildSellerSnapshot(owner.id);
    }

    return {
      token: signAuthToken({ userId: owner.id, phone: owner.phone }),
      ...snapshot,
    };
  },

  async getMe(ownerId: string) {
    return buildSellerSnapshot(ownerId);
  },

  async updateProfile(ownerId: string, input: SellerProfileInput) {
    const seller = await buildSellerSnapshot(ownerId);

    if (seller.shop.isBlocked && input.isOnline) {
      throw new ApiError(409, 'SHOP_BLOCKED', 'Blocked shop cannot go online');
    }

    const category = await prisma.category.findUnique({
      where: { id: input.categoryId },
      select: { id: true },
    });

    if (!category) {
      throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
    }

    await prisma.shop.update({
      where: { id: seller.shop.id },
      data: {
        name: input.shopName.trim(),
        categoryId: input.categoryId,
        latitude: input.latitude,
        longitude: input.longitude,
        addressText: input.addressText.trim(),
        imageUrl: input.imageUrl ?? null,
        isOnline: input.isOnline,
      },
    });

    broadcastAdminRefresh({
      kind: 'shop_profile_updated',
      shopId: seller.shop.id,
      isOnline: input.isOnline,
      at: new Date().toISOString(),
    });

    return buildSellerSnapshot(ownerId);
  },

  async createTopup(ownerId: string, input: CreateTopupInput) {
    const seller = await buildSellerSnapshot(ownerId);

    const topup = await prisma.balanceTopup.create({
      data: {
        shopId: seller.shop.id,
        paymentMethod: input.paymentMethod.trim(),
        amount: input.amount ?? 0,
        receiptUrl: input.receiptUrl.trim(),
        status: BalanceTopupStatus.pending,
      },
    });

    broadcastAdminRefresh({
      kind: 'shop_topup_pending',
      shopId: seller.shop.id,
      topupId: topup.id,
      at: new Date().toISOString(),
    });

    return {
      id: topup.id,
      amount: topup.amount,
      receiptUrl: topup.receiptUrl,
      status: topup.status,
      createdAt: topup.createdAt.toISOString(),
    };
  },
};
