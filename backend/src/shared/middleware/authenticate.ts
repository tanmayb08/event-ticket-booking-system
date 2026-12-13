import type { Request, RequestHandler } from 'express';
import type { Role } from '@prisma/client';
import type { TokenService } from '../../modules/auth/token.service';
import { UnauthorizedError } from '../errors';

declare module 'express-serve-static-core' {
  interface Request {
    user?: { id: string; role: Role };
  }
}

export function createAuthenticate(tokens: TokenService): RequestHandler {
  return (req: Request, _res, next) => {
    const authorization = req.header('authorization');
    const match = authorization?.match(/^Bearer\s+(\S+)$/i);
    if (!match) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    try {
      const payload = tokens.verify(match[1]);
      req.user = { id: payload.sub, role: payload.role };
      next();
    } catch {
      next(new UnauthorizedError('Invalid or expired token'));
    }
  };
}
