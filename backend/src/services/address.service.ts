import { Prisma } from '@prisma/client';

import { prisma } from '../config/prisma';
import { ApiError } from '../utils/api-error';
import { buildAccountSnapshot } from './account.service';

type AddressInput = {
  name: string;
  addressText: string;
  latitude: number;
  longitude: number;
  isDefault?: boolean;
};

const ensureAddressBelongsToUser = async (userId: string, addressId: string) => {
  const address = await prisma.address.findUnique({
    where: { id: addressId },
  });

  if (!address || address.userId !== userId) {
    throw new ApiError(404, 'ADDRESS_NOT_FOUND', 'Address not found');
  }

  return address;
};

const ensureSingleDefaultAddress = async (transaction: Prisma.TransactionClient, userId: string) => {
  const addresses = await transaction.address.findMany({
    where: { userId },
    orderBy: {
      name: 'asc',
    },
  });

  if (addresses.length === 0) {
    return;
  }

  const currentDefault = addresses.find((address) => address.isDefault);
  if (currentDefault) {
    return;
  }

  await transaction.address.update({
    where: { id: addresses[0].id },
    data: { isDefault: true },
  });
};

export const addressService = {
  async list(userId: string) {
    return buildAccountSnapshot(userId);
  },

  async create(userId: string, input: AddressInput) {
    await prisma.$transaction(async (transaction) => {
      if (input.isDefault) {
        await transaction.address.updateMany({
          where: { userId },
          data: { isDefault: false },
        });
      }

      await transaction.address.create({
        data: {
          userId,
          name: input.name.trim(),
          addressText: input.addressText.trim(),
          latitude: input.latitude,
          longitude: input.longitude,
          isDefault: input.isDefault ?? false,
        },
      });

      await ensureSingleDefaultAddress(transaction, userId);
    });

    return buildAccountSnapshot(userId);
  },

  async update(userId: string, addressId: string, input: AddressInput) {
    await ensureAddressBelongsToUser(userId, addressId);

    await prisma.$transaction(async (transaction) => {
      if (input.isDefault) {
        await transaction.address.updateMany({
          where: { userId },
          data: { isDefault: false },
        });
      }

      await transaction.address.update({
        where: { id: addressId },
        data: {
          name: input.name.trim(),
          addressText: input.addressText.trim(),
          latitude: input.latitude,
          longitude: input.longitude,
          ...(typeof input.isDefault === 'boolean' ? { isDefault: input.isDefault } : {}),
        },
      });

      await ensureSingleDefaultAddress(transaction, userId);
    });

    return buildAccountSnapshot(userId);
  },

  async remove(userId: string, addressId: string) {
    await ensureAddressBelongsToUser(userId, addressId);

    await prisma.$transaction(async (transaction) => {
      await transaction.address.delete({
        where: { id: addressId },
      });

      await ensureSingleDefaultAddress(transaction, userId);
    });

    return buildAccountSnapshot(userId);
  },

  async setDefault(userId: string, addressId: string) {
    await ensureAddressBelongsToUser(userId, addressId);

    await prisma.$transaction([
      prisma.address.updateMany({
        where: { userId },
        data: {
          isDefault: false,
        },
      }),
      prisma.address.update({
        where: { id: addressId },
        data: {
          isDefault: true,
        },
      }),
    ]);

    return buildAccountSnapshot(userId);
  },
};
