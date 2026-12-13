import type { RequestHandler } from 'express';
import { ForbiddenError, UnauthorizedError } from '../errors';

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.user) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }

  if (req.user.role !== 'ADMIN') {
    next(new ForbiddenError('Admin access required'));
    return;
  }

  next();
};
