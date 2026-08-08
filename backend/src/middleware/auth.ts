import { NextFunction, Request, Response } from 'express';

import { ApiError } from '../utils/api-error';
import { verifyAuthToken } from '../utils/jwt';

type AuthenticatedUser = {
  id: string;
  phone: string;
};

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export const requireAuth = (req: Request, _res: Response, next: NextFunction) => {
  try {
    const authorizationHeader = req.header('Authorization');

    if (!authorizationHeader?.startsWith('Bearer ')) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Authorization token is required');
    }

    const token = authorizationHeader.slice('Bearer '.length).trim();
    const decoded = verifyAuthToken(token);
    req.user = {
      id: decoded.userId,
      phone: decoded.phone,
    };

    next();
  } catch (error) {
    next(new ApiError(401, 'UNAUTHORIZED', 'Invalid authorization token'));
  }
};
