import type { ParamsDictionary, RequestHandler } from 'express-serve-static-core';
import { z } from 'zod';
import { ValidationError } from '../errors';

export function validate<Schema extends z.ZodType>(
  schema: Schema,
): RequestHandler<ParamsDictionary, unknown, z.infer<Schema>> {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      next(
        new ValidationError(
          'Validation failed',
          parsed.error.issues.map((issue) => ({
            field: issue.path.join('.'),
            message: issue.message,
          })),
        ),
      );
      return;
    }

    req.body = parsed.data;
    next();
  };
}
