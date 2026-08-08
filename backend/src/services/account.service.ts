import { Address, User } from '@prisma/client';

import { prisma } from '../config/prisma';
import { ApiError } from '../utils/api-error';

export const mapUser = (user: User) => ({
  id: user.id,
  phone: user.phone,
  firstName: user.firstName,
  lastName: user.lastName,
  createdAt: user.createdAt.toISOString(),
});

export const mapAddress = (address: Address) => ({
  id: address.id,
  userId: address.userId,
  name: address.name,
  latitude: address.latitude,
  longitude: address.longitude,
  addressText: address.addressText,
  isDefault: address.isDefault,
});

const getUserWithAddresses = async (userId: string) =>
  prisma.user.findUnique({
    where: { id: userId },
    include: {
      addresses: {
        orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
      },
    },
  });

export const buildAccountSnapshot = async (userId: string) => {
  const user = await getUserWithAddresses(userId);

  if (!user) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
  }

  const defaultAddress =
    user.addresses.find((address) => address.isDefault) ?? user.addresses[0] ?? null;

  return {
    user: mapUser(user),
    addresses: user.addresses.map(mapAddress),
    defaultAddress: defaultAddress ? mapAddress(defaultAddress) : null,
  };
};
