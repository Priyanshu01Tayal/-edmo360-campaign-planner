import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { isAppError } from '../utils/errors';
import { sendError } from '../utils/http';

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (isAppError(err)) {
    sendError(res, err.statusCode, err.code, err.message, err.details);
    return;
  }

  if (err instanceof ZodError) {
    const fieldErrors = err.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message
    }));
    sendError(res, 400, 'VALIDATION_ERROR', fieldErrors[0]?.message || 'Invalid request payload.', fieldErrors);
    return;
  }

  // Handle Mongoose duplicate key or cast errors gracefully
  if (typeof err === 'object' && err !== null && 'code' in err && (err as { code?: number }).code === 11000) {
    sendError(res, 409, 'DUPLICATE_RESOURCE', 'A conflicting record already exists.');
    return;
  }

  console.error('[ServerError]', err);
  sendError(res, 500, 'INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.');
}
