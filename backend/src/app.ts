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
import { EventService } from './modules/events/event.service';
import { createEventRouter } from './modules/events/event.routes';
import { PrismaEventRepository } from './modules/events/event.prisma-repository';
import { SystemClock } from './shared/clock';
import { errorHandler } from './shared/middleware/error-handler';
import { BookingService } from './modules/bookings/booking.service';
import { createBookingRouter } from './modules/bookings/booking.routes';
import { PrismaBookingRepository } from './modules/bookings/booking.prisma-repository';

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
  const events = new EventService({
    events: new PrismaEventRepository(prisma),
    clock: new SystemClock(),
  });
  const bookings = new BookingService({
    bookings: new PrismaBookingRepository(prisma),
    events: new PrismaEventRepository(prisma),
    clock: new SystemClock(),
  });

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN }));
  app.use(express.json());

  app.use('/api/auth', createAuthRouter(auth));
  app.use('/api/events', createEventRouter(events, tokens));
  app.use('/api', createBookingRouter(bookings, tokens));

  app.get('/api/health', (_request, response) => {
    response.status(200).json({ status: 'ok' });
  });

  app.use(errorHandler);

  return app;
}

export const app = createApp();
