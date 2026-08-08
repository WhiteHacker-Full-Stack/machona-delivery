import { Router } from 'express';

import { adminManagementController } from '../controllers/admin-management.controller';

export const adminManagementRouter = Router();

adminManagementRouter.get('/users', adminManagementController.listCustomers);
adminManagementRouter.get('/users/:id', adminManagementController.getCustomerDetail);
adminManagementRouter.post('/users/:id/block', adminManagementController.blockCustomer);
adminManagementRouter.post('/users/:id/unblock', adminManagementController.unblockCustomer);

adminManagementRouter.get('/shops', adminManagementController.listShops);
adminManagementRouter.get('/shops/:id', adminManagementController.getShopDetail);
adminManagementRouter.post('/shops/:id/block', adminManagementController.blockShop);
adminManagementRouter.post('/shops/:id/unblock', adminManagementController.unblockShop);

adminManagementRouter.get('/couriers', adminManagementController.listCouriers);
adminManagementRouter.get('/couriers/:id', adminManagementController.getCourierDetail);
adminManagementRouter.post('/couriers/:id/block', adminManagementController.blockCourier);
adminManagementRouter.post('/couriers/:id/unblock', adminManagementController.unblockCourier);

adminManagementRouter.post('/balance-topups/:id/reject', adminManagementController.rejectBalanceTopup);
