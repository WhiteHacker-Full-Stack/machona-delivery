import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

import { authService } from '../services/auth.service';
import { isValidUzbekPhone } from '../utils/phone';

const loginSchema = z.object({
  phone: z
    .string()
    .min(1)
    .refine(isValidUzbekPhone, 'Phone number must use +998 format'),
});

const registerSchema = z.object({
  phone: z
    .string()
    .min(1)
    .refine(isValidUzbekPhone, 'Phone number must use +998 format'),
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  address: z.object({
    name: z.string().trim().min(1),
    latitude: z.number(),
    longitude: z.number(),
    addressText: z.string().trim().min(1),
    isDefault: z.boolean().optional(),
  }),
});

export const authController = {
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = loginSchema.parse(req.body);
      const result = await authService.login(payload.phone);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = registerSchema.parse(req.body);
      const result = await authService.register(payload);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  },
};
