import { AppError } from '../utils/apiResponse.js';

export const validateBody = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return next(new AppError(errors[0]?.message || 'Validation error', 400, errors));
  }
  req.body = result.data;
  return next();
};
