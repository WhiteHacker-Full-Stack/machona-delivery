import { prisma } from '../config/prisma';
import { signAuthToken } from '../utils/jwt';
import { normalizePhone } from '../utils/phone';
import { ApiError } from '../utils/api-error';
import { buildAccountSnapshot } from './account.service';

type RegisterInput = {
  phone: string;
  firstName: string;
  lastName: string;
  address: {
    name: string;
    latitude: number;
    longitude: number;
    addressText: string;
    isDefault?: boolean;
  };
};

export const authService = {
  async login(phoneInput: string) {
    const phone = normalizePhone(phoneInput);

    const user = await prisma.user.findUnique({
      where: { phone },
      include: { addresses: true },
    });

    if (!user) {
      throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
    }

    if (user.isBlocked) {
      throw new ApiError(403, 'USER_BLOCKED', 'User account is blocked');
    }

    const snapshot = await buildAccountSnapshot(user.id);

    return {
      token: signAuthToken({ userId: user.id, phone: user.phone }),
      ...snapshot,
    };
  },

  async register(input: RegisterInput) {
    const phone = normalizePhone(input.phone);

    const existingUser = await prisma.user.findUnique({
      where: { phone },
      select: { id: true },
    });

    if (existingUser) {
      throw new ApiError(409, 'USER_ALREADY_EXISTS', 'Phone number already exists');
    }

    const user = await prisma.$transaction(async (transaction) => {
      const createdUser = await transaction.user.create({
        data: {
          phone,
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
        },
      });

      const createdAddress = await transaction.address.create({
        data: {
          userId: createdUser.id,
          name: input.address.name.trim(),
          latitude: input.address.latitude,
          longitude: input.address.longitude,
          addressText: input.address.addressText.trim(),
          isDefault: input.address.isDefault ?? true,
        },
      });

      return {
        user: createdUser,
        defaultAddress: createdAddress,
      };
    });

    const snapshot = await buildAccountSnapshot(user.user.id);

    return {
      token: signAuthToken({ userId: user.user.id, phone: user.user.phone }),
      ...snapshot,
    };
  },
};
