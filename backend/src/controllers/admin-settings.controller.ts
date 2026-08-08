import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

import { adminSettingsService } from '../services/admin-settings.service';

const pricingSchema = z.object({
  pricePerKm: z.coerce.number().nonnegative(),
  minimumDeliveryPrice: z.coerce.number().nonnegative(),
});

const commissionSchema = z.object({
  shopCommissionPercent: z.coerce.number().min(0).max(100),
  courierCommissionPercent: z.coerce.number().min(0).max(100),
});

const limitsSchema = z.object({
  shopNegativeBalanceLimit: z.coerce.number().nonnegative(),
  courierNegativeBalanceLimit: z.coerce.number().nonnegative(),
  warningThresholdType: z.enum(['percent', 'amount']),
  warningThresholdValue: z.coerce.number().nonnegative(),
  shopResponseMinutes: z.coerce.number().positive(),
  productPreparationMinutes: z.coerce.number().positive(),
  courierAcceptSeconds: z.coerce.number().positive(),
  maxDeliveryMinutes: z.coerce.number().positive(),
});

const categorySchema = z.object({
  nameUz: z.string().trim().min(2),
  nameRu: z.string().trim().min(2),
  nameEn: z.string().trim().min(2),
  icon: z.string().trim().min(1),
});

const broadcastSchema = z.object({
  audience: z.enum(['all', 'couriers', 'shops']),
  title: z.string().trim().min(3).max(120),
  message: z.string().trim().min(5).max(1000),
});

const idParamsSchema = z.object({
  id: z.string().trim().min(1),
});

const paymentMethodsSchema = z.object({
  methods: z.array(z.string().trim().min(1)),
});

export const adminSettingsController = {
  async getPricingSettings(_req: Request, res: Response, next: NextFunction) {
    try {
      const result = await adminSettingsService.getPricingSettings();
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async updatePricingSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const body = pricingSchema.parse(req.body);
      const result = await adminSettingsService.updatePricingSettings(body);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getCommissionSettings(_req: Request, res: Response, next: NextFunction) {
    try {
      const result = await adminSettingsService.getCommissionSettings();
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async updateCommissionSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const body = commissionSchema.parse(req.body);
      const result = await adminSettingsService.updateCommissionSettings(body);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getLimitSettings(_req: Request, res: Response, next: NextFunction) {
    try {
      const result = await adminSettingsService.getLimitSettings();
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async updateLimitSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const body = limitsSchema.parse(req.body);
      const result = await adminSettingsService.updateLimitSettings(body);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async listCategories(_req: Request, res: Response, next: NextFunction) {
    try {
      const result = await adminSettingsService.listCategories();
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async createCategory(req: Request, res: Response, next: NextFunction) {
    try {
      const body = categorySchema.parse(req.body);
      const result = await adminSettingsService.createCategory(body);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  },

  async updateCategory(req: Request, res: Response, next: NextFunction) {
    try {
      const params = idParamsSchema.parse(req.params);
      const body = categorySchema.parse(req.body);
      const result = await adminSettingsService.updateCategory(params.id, body);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async deleteCategory(req: Request, res: Response, next: NextFunction) {
    try {
      const params = idParamsSchema.parse(req.params);
      const result = await adminSettingsService.deleteCategory(params.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getFinanceReport(_req: Request, res: Response, next: NextFunction) {
    try {
      const result = await adminSettingsService.getFinanceReport();
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async broadcastNotification(req: Request, res: Response, next: NextFunction) {
    try {
      const body = broadcastSchema.parse(req.body);
      const result = await adminSettingsService.broadcastNotification(body);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getPaymentMethodSettings(_req: Request, res: Response, next: NextFunction) {
    try {
      const result = await adminSettingsService.getPaymentMethodSettings();
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async updatePaymentMethodSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const body = paymentMethodsSchema.parse(req.body);
      const result = await adminSettingsService.updatePaymentMethodSettings(body);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },
};
