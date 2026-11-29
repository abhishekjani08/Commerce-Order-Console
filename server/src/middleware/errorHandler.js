import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';

export function notFoundHandler(req, _res, next) {
  next(AppError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  let error = err;

  if (err?.type === 'entity.parse.failed') {
    error = AppError.badRequest('Malformed JSON body');
  } else if (err?.type === 'entity.too.large') {
    error = new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request body too large');
  } else if (err instanceof mongoose.Error.CastError) {
    error = AppError.badRequest(`Invalid value for ${err.path}`);
  } else if (err instanceof mongoose.Error.ValidationError) {
    error = AppError.badRequest(
      'Validation failed',
      Object.values(err.errors).map((e) => ({ field: e.path, message: e.message })),
    );
  }

  if (!(error instanceof AppError)) {
    // Unexpected error: log full details server-side, never leak them to the client.
    if (process.env.NODE_ENV !== 'test') console.error('[unhandled]', err);
    error = new AppError(500, 'INTERNAL_ERROR', 'An unexpected error occurred');
  }

  const body = { success: false, error: { code: error.code, message: error.message } };
  if (error.details !== undefined) body.error.details = error.details;
  res.status(error.status).json(body);
}
