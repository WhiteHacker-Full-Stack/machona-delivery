import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

import { adminService } from '../services/admin.service';

const searchQuerySchema = z.object({
  q: z.string().trim().optional(),
});

const topupParamsSchema = z.object({
  topupId: z.string().trim().min(1),
});

const confirmTopupBodySchema = z.object({
  amount: z.number().int().positive(),
});

const courierParamsSchema = z.object({
  courierId: z.string().trim().min(1),
});

export const adminController = {
  async getDashboardStats(_req: Request, res: Response, next: NextFunction) {
    try {
      const result = await adminService.getDashboardStats();
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getActiveOrders(_req: Request, res: Response, next: NextFunction) {
    try {
      const result = await adminService.getActiveOrders();
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getAlerts(_req: Request, res: Response, next: NextFunction) {
    try {
      const result = await adminService.getAlerts();
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async searchEntities(req: Request, res: Response, next: NextFunction) {
    try {
      const query = searchQuerySchema.parse(req.query);
      const result = await adminService.searchEntities(query.q ?? '');
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async toggleCourierBlock(req: Request, res: Response, next: NextFunction) {
    try {
      const params = courierParamsSchema.parse(req.params);
      const result = await adminService.toggleCourierBlock(params.courierId);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async confirmBalanceTopup(req: Request, res: Response, next: NextFunction) {
    try {
      const params = topupParamsSchema.parse(req.params);
      const body = confirmTopupBodySchema.parse(req.body);
      const result = await adminService.confirmBalanceTopup(params.topupId, body.amount);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },
};
