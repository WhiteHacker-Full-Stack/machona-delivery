import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

import { sellerProductService } from '../services/seller-product.service';
import { resolveLocale } from '../utils/locale';

const productUnits = ['kg', 'pcs', 'liter', 'gram'] as const;

const productSchema = z.object({
  imageUrl: z.string().trim().min(1),
  name: z.string().trim().min(1),
  categoryId: z.string().trim().min(1),
  price: z.number().int().positive(),
  weight: z.number().positive(),
  unit: z.enum(productUnits),
  description: z.string().optional(),
  isAvailable: z.boolean(),
});

const listSchema = z.object({
  categoryId: z.string().trim().optional(),
  query: z.string().trim().optional(),
});

const availabilitySchema = z.object({
  isAvailable: z.boolean(),
});

const bulkAvailabilitySchema = z.object({
  productIds: z.array(z.string().trim().min(1)).min(1),
  isAvailable: z.boolean(),
});

const bulkDeleteSchema = z.object({
  productIds: z.array(z.string().trim().min(1)).min(1),
});

export const sellerProductController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const query = listSchema.parse(req.query);
      const result = await sellerProductService.listProducts(
        req.user!.id,
        resolveLocale(req.header('X-Language')),
        query,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = productSchema.parse(req.body);
      const result = await sellerProductService.createProduct(req.user!.id, payload);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = productSchema.parse(req.body);
      const result = await sellerProductService.updateProduct(
        req.user!.id,
        String(req.params.productId),
        payload,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await sellerProductService.deleteProduct(
        req.user!.id,
        String(req.params.productId),
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async setAvailability(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = availabilitySchema.parse(req.body);
      const result = await sellerProductService.setAvailability(
        req.user!.id,
        String(req.params.productId),
        payload.isAvailable,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async bulkSetAvailability(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = bulkAvailabilitySchema.parse(req.body);
      const result = await sellerProductService.bulkSetAvailability(
        req.user!.id,
        payload.productIds,
        payload.isAvailable,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async bulkDelete(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = bulkDeleteSchema.parse(req.body);
      const result = await sellerProductService.bulkDelete(req.user!.id, payload.productIds);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },
};
