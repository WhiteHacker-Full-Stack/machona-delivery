import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

import { catalogService } from '../services/catalog.service';
import { adminSettingsService } from '../services/admin-settings.service';
import { resolveLocale } from '../utils/locale';

const nearbyShopsQuerySchema = z.object({
  latitude: z.coerce.number(),
  longitude: z.coerce.number(),
  radiusMeters: z.coerce.number().min(100).max(10000),
  categoryId: z.string().trim().optional(),
});

const productSearchQuerySchema = z.object({
  query: z.string().trim().min(1),
  latitude: z.coerce.number().optional(),
  longitude: z.coerce.number().optional(),
  categoryId: z.string().trim().optional(),
});

const shopDetailsQuerySchema = z.object({
  latitude: z.coerce.number().optional(),
  longitude: z.coerce.number().optional(),
});

export const catalogController = {
  async getCategories(req: Request, res: Response, next: NextFunction) {
    try {
      const locale = resolveLocale(req.header('X-Language') ?? undefined);
      const result = await catalogService.getCategories(locale);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getNearbyShops(req: Request, res: Response, next: NextFunction) {
    try {
      const locale = resolveLocale(req.header('X-Language') ?? undefined);
      const query = nearbyShopsQuerySchema.parse(req.query);
      const shops = await catalogService.getNearbyShops(query, locale);
      res.status(200).json(shops);
    } catch (error) {
      next(error);
    }
  },

  async searchProducts(req: Request, res: Response, next: NextFunction) {
    try {
      const locale = resolveLocale(req.header('X-Language') ?? undefined);
      const query = productSearchQuerySchema.parse(req.query);
      const results = await catalogService.searchProducts(query, locale);
      res.status(200).json(results);
    } catch (error) {
      next(error);
    }
  },

  async getShopDetails(req: Request, res: Response, next: NextFunction) {
    try {
      const locale = resolveLocale(req.header('X-Language') ?? undefined);
      const query = shopDetailsQuerySchema.parse(req.query);
      const result = await catalogService.getShopDetails(
        {
          shopId: String(req.params.shopId),
          latitude: query.latitude,
          longitude: query.longitude,
        },
        locale,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getPaymentMethods(_req: Request, res: Response, next: NextFunction) {
    try {
      const result = await adminSettingsService.getPaymentMethodSettings();
      res.status(200).json(result.current.methods);
    } catch (error) {
      next(error);
    }
  },
};
