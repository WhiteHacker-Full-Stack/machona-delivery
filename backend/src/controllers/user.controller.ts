import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

import { userService } from '../services/user.service';
import { isValidUzbekPhone } from '../utils/phone';

const updateProfileSchema = z.object({
  phone: z
    .string()
    .min(1)
    .refine(isValidUzbekPhone, 'Phone number must use +998 format'),
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
});

export const userController = {
  async getMe(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await userService.getMe(req.user!.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async updateMe(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = updateProfileSchema.parse(req.body);
      const result = await userService.updateMe(req.user!.id, payload);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },
};
