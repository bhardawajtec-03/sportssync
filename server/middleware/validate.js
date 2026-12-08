import { fail } from '../utils/response.js';

export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const issues = result.error.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      }));
      return fail(
        res,
        'VALIDATION_ERROR',
        issues[0]?.message || 'Validation failed.',
        400,
        issues
      );
    }
    req[source] = result.data;
    next();
  };
}
