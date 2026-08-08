import { prisma } from '../config/prisma';
import { ApiError } from '../utils/api-error';
import { signAuthToken } from '../utils/jwt';
import { normalizePhone } from '../utils/phone';
import { buildAccountSnapshot } from './account.service';

type UpdateProfileInput = {
  phone: string;
  firstName: string;
  lastName: string;
};

export const userService = {
  async getMe(userId: string) {
    return buildAccountSnapshot(userId);
  },

  async updateMe(userId: string, input: UpdateProfileInput) {
    const normalizedPhone = normalizePhone(input.phone);

    const existingUser = await prisma.user.findFirst({
      where: {
        phone: normalizedPhone,
        NOT: {
          id: userId,
        },
      },
      select: {
        id: true,
      },
    });

    if (existingUser) {
      throw new ApiError(409, 'USER_ALREADY_EXISTS', 'Phone number already exists');
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        phone: normalizedPhone,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
      },
    });

    const snapshot = await buildAccountSnapshot(userId);

    return {
      token: signAuthToken({ userId, phone: updatedUser.phone }),
      ...snapshot,
    };
  },
};
