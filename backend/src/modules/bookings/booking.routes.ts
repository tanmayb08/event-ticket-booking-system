import { Router } from 'express';
import type { TokenService } from '../auth/token.service';
import { createAuthenticate } from '../../shared/middleware/authenticate';
import { validate } from '../../shared/middleware/validate';
import { BookingController } from './booking.controller';
import { bookSchema } from './booking.schemas';
import type { BookingService } from './booking.service';

export function createBookingRouter(
  service: BookingService,
  tokens: TokenService,
): Router {
  const router = Router();
  const authenticate = createAuthenticate(tokens);
  const controller = new BookingController(service);

  router.post(
    '/events/:id/book',
    authenticate,
    validate(bookSchema),
    controller.book,
  );
  router.get('/bookings/me', authenticate, controller.mine);
  router.post('/bookings/:id/cancel', authenticate, controller.cancel);

  return router;
}
