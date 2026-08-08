import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

import { courierService } from '../services/courier.service';
import { resolveLocale } from '../utils/locale';
import { isValidUzbekPhone } from '../utils/phone';

const courierLoginSchema = z.object({
  phone: z
    .string()
    .min(1)
    .refine(isValidUzbekPhone, 'Phone number must use +998 format'),
});

const courierRegisterSchema = z.object({
  phone: z
    .string()
    .min(1)
    .refine(isValidUzbekPhone, 'Phone number must use +998 format'),
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
});

const courierProfileSchema = z.object({
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
});

const courierStatusSchema = z.object({
  isOnline: z.boolean(),
});

const courierLocationSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
});

const topupSchema = z.object({
  paymentMethod: z.string().trim().min(1),
  receiptUrl: z.string().trim().min(1),
  amount: z.number().int().nonnegative().optional(),
});

const mapOverviewQuerySchema = z.object({
  radiusMeters: z.coerce.number().int().positive().max(20_000).optional(),
});

const reportRangeSchema = z.object({
  range: z.enum(['today', 'week', 'month']).default('week'),
});

export const courierController = {
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = courierRegisterSchema.parse(req.body);
      const result = await courierService.register(payload);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  },

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = courierLoginSchema.parse(req.body);
      const result = await courierService.login(payload.phone);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getMe(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await courierService.getMe(req.user!.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = courierProfileSchema.parse(req.body);
      const result = await courierService.updateProfile(req.user!.id, payload);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async updateStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = courierStatusSchema.parse(req.body);
      const result = await courierService.updateStatus(req.user!.id, payload);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async updateLocation(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = courierLocationSchema.parse(req.body);
      const result = await courierService.updateLocation(req.user!.id, payload);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async createTopup(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = topupSchema.parse(req.body);
      const result = await courierService.createTopup(req.user!.id, payload);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getMapOverview(req: Request, res: Response, next: NextFunction) {
    try {
      const query = mapOverviewQuerySchema.parse(req.query);
      const locale = resolveLocale(req.header('X-Language') ?? undefined);
      const result = await courierService.getMapOverview(
        req.user!.id,
        locale,
        query.radiusMeters,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getDeliveryHistory(req: Request, res: Response, next: NextFunction) {
    try {
      const query = reportRangeSchema.parse(req.query);
      const result = await courierService.getDeliveryHistory(req.user!.id, query.range);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getStats(req: Request, res: Response, next: NextFunction) {
    try {
      const query = reportRangeSchema.parse(req.query);
      const result = await courierService.getStats(req.user!.id, query.range);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getBalanceHistory(req: Request, res: Response, next: NextFunction) {
    try {
      const query = reportRangeSchema.parse(req.query);
      const result = await courierService.getBalanceHistory(req.user!.id, query.range);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },
};
