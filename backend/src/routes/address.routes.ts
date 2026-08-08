import { Router } from 'express';

import { addressController } from '../controllers/address.controller';
import { requireAuth } from '../middleware/auth';

export const addressRouter = Router();

addressRouter.use(requireAuth);

addressRouter.get('/', addressController.list);
addressRouter.post('/', addressController.create);
addressRouter.put('/:addressId', addressController.update);
addressRouter.delete('/:addressId', addressController.remove);
addressRouter.patch('/:addressId/default', addressController.setDefault);
