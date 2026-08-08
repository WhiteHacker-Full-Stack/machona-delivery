import { Router } from 'express';

import { adminOrderReportController } from '../controllers/admin-order-report.controller';

export const adminOrderReportRouter = Router();

adminOrderReportRouter.get('/orders', adminOrderReportController.listOrders);
adminOrderReportRouter.get('/orders/:id', adminOrderReportController.getOrderDetail);
adminOrderReportRouter.get('/reports/summary', adminOrderReportController.getSummaryReport);
adminOrderReportRouter.get('/reports/shops', adminOrderReportController.getShopReports);
adminOrderReportRouter.get('/reports/couriers', adminOrderReportController.getCourierReports);
adminOrderReportRouter.get('/alerts/history', adminOrderReportController.getAlertsHistory);
adminOrderReportRouter.get('/reports/export', adminOrderReportController.getExportPayload);
