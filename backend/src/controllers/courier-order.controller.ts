import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

import { orderService } from '../services/order.service';

const skipSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

const warningSchema = z.object({
  response: z.enum(['traffic', '5_minutes', 'other']),
  message: z.string().trim().max(300).optional(),
});

export const courierOrderController = {
  async getDashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await orderService.getCourierDashboard(req.user!.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async accept(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await orderService.acceptOrderForCourier(String(req.params.orderId), req.user!.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async skip(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = skipSchema.parse(req.body ?? {});
      const result = await orderService.skipOrderForCourier(
        String(req.params.orderId),
        req.user!.id,
        payload.reason,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async arrived(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await orderService.markCourierArrivedAtShop(String(req.params.orderId), req.user!.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async pickedUp(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await orderService.markCourierPickedUpOrder(String(req.params.orderId), req.user!.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async delivered(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await orderService.markOrderDeliveredByCourier(String(req.params.orderId), req.user!.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async warning(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = warningSchema.parse(req.body);
      const result = await orderService.sendDelayWarningForCourier(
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
