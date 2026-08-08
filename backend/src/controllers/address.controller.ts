import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

import { addressService } from '../services/address.service';

const addressSchema = z.object({
  name: z.string().trim().min(1),
  addressText: z.string().trim().min(1),
  latitude: z.number(),
  longitude: z.number(),
  isDefault: z.boolean().optional(),
});

export const addressController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await addressService.list(req.user!.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = addressSchema.parse(req.body);
      const result = await addressService.create(req.user!.id, payload);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = addressSchema.parse(req.body);
      const result = await addressService.update(
        req.user!.id,
        String(req.params.addressId),
        payload,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await addressService.remove(req.user!.id, String(req.params.addressId));
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async setDefault(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await addressService.setDefault(req.user!.id, String(req.params.addressId));
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },
};
