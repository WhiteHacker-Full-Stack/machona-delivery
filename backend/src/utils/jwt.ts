import jwt from 'jsonwebtoken';

import { env } from '../config/env';

export const signAuthToken = (payload: { userId: string; phone: string }) =>
  jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: '30d',
  });

export const verifyAuthToken = (token: string) =>
  jwt.verify(token, env.JWT_SECRET) as {
    userId: string;
    phone: string;
    iat: number;
    exp: number;
  };
