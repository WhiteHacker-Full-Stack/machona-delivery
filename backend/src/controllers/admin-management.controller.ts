import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

import { adminManagementService } from '../services/admin-management.service';

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
  query: z.string().trim().optional(),
  status: z.enum(['all', 'active', 'blocked']).optional(),
  balance: z.enum(['all', 'negative', 'positive']).optional(),
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
});

const blockBodySchema = z.object({
  reason: z.string().trim().min(3),
});

const idParamsSchema = z.object({
  id: z.string().trim().min(1),
});

const buildListParams = (query: z.infer<typeof listQuerySchema>) => {
  const bounds = adminManagementService.getDateBounds(query.from, query.to);

  return {
    page: query.page ?? 1,
    pageSize: query.pageSize ?? 10,
    query: query.query,
    status: query.status ?? 'all',
    balance: query.balance ?? 'all',
    from: bounds.from,
    to: bounds.to,
  } as const;
};

export const adminManagementController = {
  async listCustomers(req: Request, res: Response, next: NextFunction) {
    try {
      const query = listQuerySchema.parse(req.query);
      const result = await adminManagementService.listCustomers(buildListParams(query));
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getCustomerDetail(req: Request, res: Response, next: NextFunction) {
    try {
      const params = idParamsSchema.parse(req.params);
      const result = await adminManagementService.getCustomerDetail(params.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async blockCustomer(req: Request, res: Response, next: NextFunction) {
    try {
      const params = idParamsSchema.parse(req.params);
      const body = blockBodySchema.parse(req.body);
      await adminManagementService.blockCustomer(params.id, body.reason);
      res.status(200).json({ success: true });
    } catch (error) {
      next(error);
    }
  },

  async unblockCustomer(req: Request, res: Response, next: NextFunction) {
    try {
      const params = idParamsSchema.parse(req.params);
      await adminManagementService.unblockCustomer(params.id);
      res.status(200).json({ success: true });
    } catch (error) {
      next(error);
    }
  },

  async listShops(req: Request, res: Response, next: NextFunction) {
    try {
      const query = listQuerySchema.parse(req.query);
      const result = await adminManagementService.listShops(buildListParams(query));
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getShopDetail(req: Request, res: Response, next: NextFunction) {
    try {
      const params = idParamsSchema.parse(req.params);
      const result = await adminManagementService.getShopDetail(params.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async blockShop(req: Request, res: Response, next: NextFunction) {
    try {
      const params = idParamsSchema.parse(req.params);
      const body = blockBodySchema.parse(req.body);
      await adminManagementService.blockShop(params.id, body.reason);
      res.status(200).json({ success: true });
    } catch (error) {
      next(error);
    }
  },

  async unblockShop(req: Request, res: Response, next: NextFunction) {
    try {
      const params = idParamsSchema.parse(req.params);
      await adminManagementService.unblockShop(params.id);
      res.status(200).json({ success: true });
    } catch (error) {
      next(error);
    }
  },

  async listCouriers(req: Request, res: Response, next: NextFunction) {
    try {
      const query = listQuerySchema.parse(req.query);
      const result = await adminManagementService.listCouriers(buildListParams(query));
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getCourierDetail(req: Request, res: Response, next: NextFunction) {
    try {
      const params = idParamsSchema.parse(req.params);
      const result = await adminManagementService.getCourierDetail(params.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async blockCourier(req: Request, res: Response, next: NextFunction) {
    try {
      const params = idParamsSchema.parse(req.params);
      const body = blockBodySchema.parse(req.body);
      await adminManagementService.blockCourier(params.id, body.reason);
      res.status(200).json({ success: true });
    } catch (error) {
      next(error);
    }
  },

  async unblockCourier(req: Request, res: Response, next: NextFunction) {
    try {
      const params = idParamsSchema.parse(req.params);
      await adminManagementService.unblockCourier(params.id);
      res.status(200).json({ success: true });
    } catch (error) {
      next(error);
    }
  },

  async rejectBalanceTopup(req: Request, res: Response, next: NextFunction) {
    try {
      const params = idParamsSchema.parse(req.params);
      const result = await adminManagementService.rejectBalanceTopup(params.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },
};
