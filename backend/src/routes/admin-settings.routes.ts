import { Router } from 'express';

import { adminSettingsController } from '../controllers/admin-settings.controller';

export const adminSettingsRouter = Router();

adminSettingsRouter.get('/settings/pricing', adminSettingsController.getPricingSettings);
adminSettingsRouter.put('/settings/pricing', adminSettingsController.updatePricingSettings);

adminSettingsRouter.get('/settings/commissions', adminSettingsController.getCommissionSettings);
adminSettingsRouter.put('/settings/commissions', adminSettingsController.updateCommissionSettings);

adminSettingsRouter.get('/settings/limits', adminSettingsController.getLimitSettings);
adminSettingsRouter.put('/settings/limits', adminSettingsController.updateLimitSettings);

adminSettingsRouter.get('/settings/payment-methods', adminSettingsController.getPaymentMethodSettings);
adminSettingsRouter.put('/settings/payment-methods', adminSettingsController.updatePaymentMethodSettings);

adminSettingsRouter.get('/categories', adminSettingsController.listCategories);
adminSettingsRouter.post('/categories', adminSettingsController.createCategory);
adminSettingsRouter.put('/categories/:id', adminSettingsController.updateCategory);
adminSettingsRouter.delete('/categories/:id', adminSettingsController.deleteCategory);

adminSettingsRouter.get('/finance/report', adminSettingsController.getFinanceReport);
adminSettingsRouter.post('/notifications/broadcast', adminSettingsController.broadcastNotification);
