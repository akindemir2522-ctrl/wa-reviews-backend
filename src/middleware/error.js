import { logger } from '../config/logger.js';

export function errorHandler(err, _req, res, _next) {
  logger.error({ err }, 'unhandled');
  const status = err.status || 500;
  res.status(status).json({ error: err.code || 'internal_error', message: err.message });
}

export class AppError extends Error {
  constructor(code, message, status = 400) { super(message); this.code = code; this.status = status; }
}
