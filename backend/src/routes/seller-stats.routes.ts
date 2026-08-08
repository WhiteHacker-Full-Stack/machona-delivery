import { Router } from 'express';

import { sellerStatsController } from '../controllers/seller-stats.controller';
import { requireAuth } from '../middleware/auth';

export const sellerStatsRouter = Router();

sellerStatsRouter.use(requireAuth);

sellerStatsRouter.get('/summary', sellerStatsController.getSummary);
sellerStatsRouter.get('/report', sellerStatsController.getReport);
