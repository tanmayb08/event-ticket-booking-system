import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { AuthService } from './modules/auth/auth.service';
import { createAuthRouter } from './modules/auth/auth.routes';
import { BcryptPasswordHasher } from './modules/auth/password-hasher';
import { JwtTokenService } from './modules/auth/token.service';
import { PrismaUserRepository } from './modules/users/user.repository';
import { createAuthenticate } from './shared/middleware/authenticate';
import { errorHandler } from './shared/middleware/error-handler';

export function createApp() {
  const app = express();
  const tokens = new JwtTokenService({
    secret: env.JWT_SECRET,
    expiresIn: env.JWT_EXPIRES_IN as import('jsonwebtoken').SignOptions['expiresIn'],
  });
  const auth = new AuthService({
    users: new PrismaUserRepository(prisma),
    hasher: new BcryptPasswordHasher(),
    tokens,
  });

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN }));
  app.use(express.json());

  app.use('/api/auth', createAuthRouter(auth));
  app.use('/api/events', createAuthenticate(tokens));

  app.get('/api/health', (_request, response) => {
    response.status(200).json({ status: 'ok' });
  });

  app.use(errorHandler);

  return app;
}

export const app = createApp();
