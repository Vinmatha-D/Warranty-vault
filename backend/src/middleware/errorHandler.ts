import { Request, Response, NextFunction } from 'express';

/**
 * Global error handler middleware.
 * SECURITY: Never leaks internal error details (stack traces, file paths,
 * database errors) to the client. Logs full details server-side only.
 */
export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  // Log full error details server-side for debugging
  console.error(`❌ [${new Date().toISOString()}] ${req.method} ${req.path}:`, {
    message: err.message,
    stack: process.env.NODE_ENV !== 'production' ? err.stack : undefined,
    ip: req.ip,
  });

  const statusCode = err.statusCode || err.status || 500;

  // Return generic error to client — never expose internals
  res.status(statusCode).json({
    success: false,
    error: statusCode === 500
      ? 'An internal server error occurred. Please try again later.'
      : err.message || 'Request failed.',
    timestamp: new Date().toISOString(),
  });
}
