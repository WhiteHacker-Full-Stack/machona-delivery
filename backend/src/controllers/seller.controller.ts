import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

import { sellerService } from '../services/seller.service';
import { isValidUzbekPhone } from '../utils/phone';

const sellerLoginSchema = z.object({
  phone: z
    .string()
    .min(1)
    .refine(isValidUzbekPhone, 'Phone number must use +998 format'),
});

const sellerRegisterSchema = z.object({
  phone: z
    .string()
    .min(1)
    .refine(isValidUzbekPhone, 'Phone number must use +998 format'),
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  shopName: z.string().trim().min(1),
  categoryId: z.string().trim().min(1),
  addressText: z.string().trim().min(1),
  latitude: z.number(),
  longitude: z.number(),
});

const sellerProfileSchema = z.object({
  shopName: z.string().trim().min(1),
  categoryId: z.string().trim().min(1),
  addressText: z.string().trim().min(1),
  latitude: z.number(),
  longitude: z.number(),
  imageUrl: z.string().trim().nullable().optional(),
  isOnline: z.boolean(),
});

const topupSchema = z.object({
  paymentMethod: z.string().trim().min(1),
  receiptUrl: z.string().trim().min(1),
  amount: z.number().int().nonnegative().optional(),
});

export const sellerController = {
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = sellerRegisterSchema.parse(req.body);
      const result = await sellerService.register(payload);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  },

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = sellerLoginSchema.parse(req.body);
      const result = await sellerService.login(payload.phone);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getMe(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await sellerService.getMe(req.user!.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = sellerProfileSchema.parse(req.body);
      const result = await sellerService.updateProfile(req.user!.id, payload);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async createTopup(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = topupSchema.parse(req.body);
      const result = await sellerService.createTopup(req.user!.id, payload);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  },
};
