import { Router } from 'express';
import { z } from 'zod';
import { ValidationError } from '../../shared/errors';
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

function validationError(error: z.ZodError): ValidationError {
  return new ValidationError(
    'Validation failed',
    error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    })),
  );
}

export function createAuthRouter(service: AuthService): Router {
  const router = Router();

  router.post('/register', async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      throw validationError(parsed.error);
    }

    const result = await service.register(parsed.data);
    res.status(201).json(result);
  });

  router.post('/login', async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      throw validationError(parsed.error);
    }

    const result = await service.login(parsed.data);
    res.status(200).json(result);
  });

  return router;
}
