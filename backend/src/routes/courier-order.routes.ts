import { Router } from 'express';

import { courierOrderController } from '../controllers/courier-order.controller';
import { requireAuth } from '../middleware/auth';

export const courierOrderRouter = Router();

courierOrderRouter.use(requireAuth);

courierOrderRouter.get('/dashboard', courierOrderController.getDashboard);
courierOrderRouter.post('/:orderId/accept', courierOrderController.accept);
courierOrderRouter.post('/:orderId/skip', courierOrderController.skip);
courierOrderRouter.post('/:orderId/arrived', courierOrderController.arrived);
courierOrderRouter.post('/:orderId/picked-up', courierOrderController.pickedUp);
courierOrderRouter.post('/:orderId/delivered', courierOrderController.delivered);
courierOrderRouter.post('/:orderId/warnings', courierOrderController.warning);
