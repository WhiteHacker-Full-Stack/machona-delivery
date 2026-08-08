import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

import { sellerStatsService } from '../services/seller-stats.service';

const reportQuerySchema = z.object({
  range: z.enum(['today', 'week', 'month', 'year', 'custom']).optional(),
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
});

export const sellerStatsController = {
  async getSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await sellerStatsService.getSummary(req.user!.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getReport(req: Request, res: Response, next: NextFunction) {
    try {
      const query = reportQuerySchema.parse(req.query);
      const result = await sellerStatsService.getReport(req.user!.id, {
        range: query.range ?? 'today',
        from: query.from,
        to: query.to,
      });
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },
};
