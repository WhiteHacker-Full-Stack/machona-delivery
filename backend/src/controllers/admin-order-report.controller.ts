import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

import { adminOrderReportService } from '../services/admin-order-report.service';

const listOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(200).optional(),
  status: z.string().trim().optional(),
  shopId: z.string().trim().optional(),
  courierId: z.string().trim().optional(),
  problematic: z
    .union([z.literal('true'), z.literal('false')])
    .transform((value) => value === 'true')
    .optional(),
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
});

const summaryQuerySchema = z.object({
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
});

const exportQuerySchema = summaryQuerySchema.extend({
  metrics: z.string().trim().optional(),
});

const orderParamsSchema = z.object({
  id: z.string().trim().min(1),
});

const toListParams = (query: z.infer<typeof listOrdersQuerySchema>) => {
  const bounds = adminOrderReportService.getDateBounds(query.from, query.to);

  return {
    page: query.page ?? 1,
    pageSize: query.pageSize ?? 20,
    status: query.status,
    shopId: query.shopId,
    courierId: query.courierId,
    problematic: query.problematic ?? false,
    from: bounds.from,
    to: bounds.to,
  };
};

const toRangeParams = (query: z.infer<typeof summaryQuerySchema>) => {
  const bounds = adminOrderReportService.getDateBounds(query.from, query.to);
  return bounds;
};

export const adminOrderReportController = {
  async listOrders(req: Request, res: Response, next: NextFunction) {
    try {
      const query = listOrdersQuerySchema.parse(req.query);
      const result = await adminOrderReportService.listOrders(toListParams(query));
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getOrderDetail(req: Request, res: Response, next: NextFunction) {
    try {
      const params = orderParamsSchema.parse(req.params);
      const result = await adminOrderReportService.getOrderDetail(params.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getSummaryReport(req: Request, res: Response, next: NextFunction) {
    try {
      const query = summaryQuerySchema.parse(req.query);
      const result = await adminOrderReportService.getSummaryReport(toRangeParams(query));
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getShopReports(req: Request, res: Response, next: NextFunction) {
    try {
      const query = summaryQuerySchema.parse(req.query);
      const result = await adminOrderReportService.getShopReports(toRangeParams(query));
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getCourierReports(req: Request, res: Response, next: NextFunction) {
    try {
      const query = summaryQuerySchema.parse(req.query);
      const result = await adminOrderReportService.getCourierReports(toRangeParams(query));
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getAlertsHistory(req: Request, res: Response, next: NextFunction) {
    try {
      const query = listOrdersQuerySchema.parse(req.query);
      const result = await adminOrderReportService.getAlertsHistory(toListParams(query));
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getExportPayload(req: Request, res: Response, next: NextFunction) {
    try {
      const query = exportQuerySchema.parse(req.query);
      const bounds = adminOrderReportService.getDateBounds(query.from, query.to);
      const metrics = query.metrics
        ? query.metrics
            .split(',')
            .map((metric) => metric.trim())
            .filter(Boolean)
        : [];
      const result = await adminOrderReportService.getExportPayload({
        from: bounds.from,
        to: bounds.to,
        metrics,
      });
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },
};
