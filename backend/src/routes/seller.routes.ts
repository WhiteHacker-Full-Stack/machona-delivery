import { Router } from 'express';

import { sellerController } from '../controllers/seller.controller';
import { requireAuth } from '../middleware/auth';

export const sellerRouter = Router();

sellerRouter.post('/auth/register', sellerController.register);
sellerRouter.post('/auth/login', sellerController.login);

sellerRouter.use(requireAuth);

sellerRouter.get('/me', sellerController.getMe);
sellerRouter.put('/profile', sellerController.updateProfile);
sellerRouter.post('/topups', sellerController.createTopup);
