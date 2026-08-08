import { Router } from 'express';

import { adminController } from '../controllers/admin.controller';

export const adminRouter = Router();

adminRouter.get('/dashboard/stats', adminController.getDashboardStats);
adminRouter.get('/orders/active', adminController.getActiveOrders);
adminRouter.get('/alerts', adminController.getAlerts);
adminRouter.get('/users/search', adminController.searchEntities);
adminRouter.post('/couriers/:courierId/toggle-block', adminController.toggleCourierBlock);
adminRouter.post('/balance-topups/:topupId/confirm', adminController.confirmBalanceTopup);
