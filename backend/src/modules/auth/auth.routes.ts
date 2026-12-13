import { Router } from 'express';
import type { Request } from 'express';
import { z } from 'zod';
import { validate } from '../../shared/middleware/validate';
import { AuthService } from './auth.service';

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  email: z.string().trim().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1, 'Password is required'),
});

export function createAuthRouter(service: AuthService): Router {
  const router = Router();

  router.post(
    '/register',
    validate(registerSchema),
    async (req: Request<never, unknown, z.infer<typeof registerSchema>>, res) => {
      const result = await service.register(req.body);
      res.status(201).json(result);
    },
  );

  router.post(
    '/login',
    validate(loginSchema),
    async (req: Request<never, unknown, z.infer<typeof loginSchema>>, res) => {
      const result = await service.login(req.body);
      res.status(200).json(result);
    },
  );

  return router;
}
