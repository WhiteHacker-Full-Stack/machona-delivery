import { Router } from 'express';

import { courierController } from '../controllers/courier.controller';
import { requireAuth } from '../middleware/auth';

export const courierRouter = Router();

courierRouter.post('/auth/register', courierController.register);
courierRouter.post('/auth/login', courierController.login);

courierRouter.use(requireAuth);

courierRouter.get('/me', courierController.getMe);
courierRouter.get('/map', courierController.getMapOverview);
courierRouter.get('/history', courierController.getDeliveryHistory);
courierRouter.get('/stats', courierController.getStats);
courierRouter.get('/balance-history', courierController.getBalanceHistory);
courierRouter.put('/profile', courierController.updateProfile);
courierRouter.patch('/status', courierController.updateStatus);
courierRouter.post('/location', courierController.updateLocation);
courierRouter.post('/topups', courierController.createTopup);
