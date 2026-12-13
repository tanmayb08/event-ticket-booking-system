import { Router } from 'express';
import type { TokenService } from '../auth/token.service';
import { createAuthenticate } from '../../shared/middleware/authenticate';
import { requireAdmin } from '../../shared/middleware/require-admin';
import type { EventService } from './event.service';
import { EventController } from './event.controller';

export function createEventRouter(
  service: EventService,
  tokens: TokenService,
): Router {
  const router = Router();
  const controller = new EventController(service);

  router.use(createAuthenticate(tokens));
  router.get('/search', controller.search);
  router.get('/', controller.list);
  router.post('/', requireAdmin, controller.create);
  router.put('/:id', requireAdmin, controller.update);
  router.delete('/:id', requireAdmin, controller.remove);
  router.post('/:id/add-seats', requireAdmin, controller.addSeats);

  return router;
}
