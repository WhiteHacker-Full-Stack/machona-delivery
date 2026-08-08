import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

import { orderService } from '../services/order.service';

const createOrderSchema = z.object({
  shopId: z.string().trim().min(1),
  deliveryPrice: z.number().int().nonnegative(),
  deliveryAddress: z.object({
    label: z.string().trim().optional(),
    addressText: z.string().trim().min(1),
    latitude: z.number(),
    longitude: z.number(),
  }),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        quantity: z.number().int().min(1),
      }),
    )
    .min(1),
});

const ratingSchema = z.object({
  shopRating: z.number().int().min(1).max(5).optional(),
  shopComment: z.string().trim().max(500).optional(),
  courierRating: z.number().int().min(1).max(5).optional(),
  courierComment: z.string().trim().max(500).optional(),
});

const historyFilterSchema = z.object({
  filter: z.enum(['all', 'completed', 'cancelled']).optional(),
});

export const orderController = {
  async listOrders(req: Request, res: Response, next: NextFunction) {
    try {
      const query = historyFilterSchema.parse(req.query);
      const result = await orderService.listOrdersForUser(req.user!.id, query.filter ?? 'all');
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async createOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = createOrderSchema.parse(req.body);
      const result = await orderService.createOrder(req.user!.id, payload);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getOrderTracking(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await orderService.getOrderTrackingForUser(
        String(req.params.orderId),
        req.user!.id,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async submitRating(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = ratingSchema.parse(req.body);
      const result = await orderService.submitRating(
        String(req.params.orderId),
        req.user!.id,
        payload,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },
};
