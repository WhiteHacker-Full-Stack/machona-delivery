import { Router } from 'express';

import { sellerProductController } from '../controllers/seller-product.controller';
import { requireAuth } from '../middleware/auth';

export const sellerProductRouter = Router();

sellerProductRouter.use(requireAuth);

sellerProductRouter.get('/', sellerProductController.list);
sellerProductRouter.post('/', sellerProductController.create);
sellerProductRouter.patch('/bulk/availability', sellerProductController.bulkSetAvailability);
sellerProductRouter.post('/bulk-delete', sellerProductController.bulkDelete);
sellerProductRouter.put('/:productId', sellerProductController.update);
sellerProductRouter.delete('/:productId', sellerProductController.remove);
sellerProductRouter.patch('/:productId/availability', sellerProductController.setAvailability);
