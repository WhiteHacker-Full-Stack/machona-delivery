import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

import { orderService } from '../services/order.service';

const dashboardQuerySchema = z.object({
  range: z.enum(['today', 'week', 'month']).optional(),
});

const confirmSchema = z.object({
  estimatedMinutes: z.number().int().min(1).max(120).optional(),
});

const rejectSchema = z.object({
  message: z.string().trim().optional(),
});

const warningSchema = z.object({
  response: z.enum(['5_minutes', '10_minutes', 'other']),
  message: z.string().trim().optional(),
});

export const sellerOrderController = {
  async getDashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const query = dashboardQuerySchema.parse(req.query);
      const result = await orderService.getSellerDashboard(
        req.user!.id,
        query.range ?? 'today',
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await orderService.getSellerOrderById(
        String(req.params.orderId),
        req.user!.id,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async confirm(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = confirmSchema.parse(req.body);
      const result = await orderService.confirmOrderForSeller(
        String(req.params.orderId),
        req.user!.id,
        payload.estimatedMinutes,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async reject(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = rejectSchema.parse(req.body);
      const result = await orderService.rejectOrderForSeller(
        String(req.params.orderId),
        req.user!.id,
        payload.message,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async sendWarning(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = warningSchema.parse(req.body);
      const result = await orderService.sendPreparationWarningForSeller(
        String(req.params.orderId),
        req.user!.id,
        payload,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async markReady(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await orderService.markOrderReadyForSeller(
        String(req.params.orderId),
        req.user!.id,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },
};
