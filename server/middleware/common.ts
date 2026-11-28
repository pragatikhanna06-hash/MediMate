import type { Request, Response, NextFunction } from 'express';
import { validationResult } from 'express-validator';
import rateLimit from 'express-rate-limit';

export function handleValidation(req: Request, res: Response, next: NextFunction): void {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({
      success: false,
      message: errors.array()[0]?.msg || 'Validation failed.',
      errors: errors.array().map((e) => ({ field: (e as any).path || 'field', message: e.msg })),
    });
    return;
  }
  next();
}

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication requests. Please wait a few minutes and try again.',
  },
});

export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction): void {
  console.error('API Error:', err?.message || err);
  const statusCode = err?.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: statusCode < 500 ? err.message : 'An unexpected server error occurred.',
  });
}
