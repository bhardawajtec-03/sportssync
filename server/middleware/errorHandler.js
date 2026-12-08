import { fail } from '../utils/response.js';

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function errorHandler(err, _req, res, _next) {
  if (err?.code === 11000) {
    return fail(res, 'DUPLICATE_ENTRY', 'A record with these unique details already exists.', 409);
  }
  if (err?.name === 'CastError') {
    return fail(res, 'INVALID_ID', 'Invalid resource identifier format.', 400);
  }
  if (err?.status) {
    return fail(res, err.code || 'APP_ERROR', err.message, err.status, err.details);
  }
  console.error('Unhandled server error:', err);
  return fail(res, 'INTERNAL_ERROR', err?.message || 'Internal server error', 500);
}
