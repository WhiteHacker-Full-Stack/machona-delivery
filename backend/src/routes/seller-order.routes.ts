import { Router } from 'express';

import { sellerOrderController } from '../controllers/seller-order.controller';
import { requireAuth } from '../middleware/auth';

export const sellerOrderRouter = Router();

sellerOrderRouter.use(requireAuth);

sellerOrderRouter.get('/dashboard', sellerOrderController.getDashboard);
sellerOrderRouter.get('/:orderId', sellerOrderController.getById);
sellerOrderRouter.post('/:orderId/confirm', sellerOrderController.confirm);
sellerOrderRouter.post('/:orderId/reject', sellerOrderController.reject);
sellerOrderRouter.post('/:orderId/warnings', sellerOrderController.sendWarning);
sellerOrderRouter.post('/:orderId/ready', sellerOrderController.markReady);
