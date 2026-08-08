import { Router } from 'express';

import { catalogController } from '../controllers/catalog.controller';

export const catalogRouter = Router();

catalogRouter.get('/categories', catalogController.getCategories);
catalogRouter.get('/shops/nearby', catalogController.getNearbyShops);
catalogRouter.get('/shops/:shopId', catalogController.getShopDetails);
catalogRouter.get('/products/search', catalogController.searchProducts);
catalogRouter.get('/payment-methods', catalogController.getPaymentMethods);
