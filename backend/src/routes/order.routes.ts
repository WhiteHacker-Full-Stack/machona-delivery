import { Router } from 'express';

import { orderController } from '../controllers/order.controller';
import { requireAuth } from '../middleware/auth';

export const orderRouter = Router();

orderRouter.use(requireAuth);

orderRouter.get('/', orderController.listOrders);
orderRouter.post('/', orderController.createOrder);
orderRouter.get('/:orderId', orderController.getOrderTracking);
orderRouter.post('/:orderId/ratings', orderController.submitRating);
