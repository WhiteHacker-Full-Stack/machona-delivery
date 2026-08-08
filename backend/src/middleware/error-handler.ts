import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

import { ApiError } from '../utils/api-error';

export const errorHandler = (
  error: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
) => {
  if (error instanceof ZodError) {
    const fields = error.flatten().fieldErrors;

    res.status(400).json({
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      fields,
    });
    return;
  }

  if (error instanceof ApiError) {
    res.status(error.statusCode).json({
      code: error.code,
      message: error.message,
      fields: error.fields,
    });
    return;
  }

  res.status(500).json({
    code: 'UNKNOWN_ERROR',
    message: 'Internal server error',
  });
};
