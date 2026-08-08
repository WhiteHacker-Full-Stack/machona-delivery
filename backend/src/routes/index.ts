import { Router } from 'express';

import { adminOrderReportRouter } from './admin-order-report.routes';
import { adminSettingsRouter } from './admin-settings.routes';
import { adminManagementRouter } from './admin-management.routes';
import { addressRouter } from './address.routes';
import { adminRouter } from './admin.routes';
import { authRouter } from './auth.routes';
import { catalogRouter } from './catalog.routes';
import { courierOrderRouter } from './courier-order.routes';
import { courierRouter } from './courier.routes';
import { orderRouter } from './order.routes';
import { sellerOrderRouter } from './seller-order.routes';
import { sellerRouter } from './seller.routes';
import { sellerProductRouter } from './seller-product.routes';
import { sellerStatsRouter } from './seller-stats.routes';
import { userRouter } from './user.routes';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'machona-auth-api',
  });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/admin', adminRouter);
apiRouter.use('/admin', adminManagementRouter);
apiRouter.use('/admin', adminSettingsRouter);
apiRouter.use('/admin', adminOrderReportRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/addresses', addressRouter);
apiRouter.use('/catalog', catalogRouter);
apiRouter.use('/orders', orderRouter);
apiRouter.use('/courier', courierRouter);
apiRouter.use('/courier/orders', courierOrderRouter);
apiRouter.use('/seller', sellerRouter);
apiRouter.use('/seller/products', sellerProductRouter);
apiRouter.use('/seller/orders', sellerOrderRouter);
apiRouter.use('/seller/stats', sellerStatsRouter);
