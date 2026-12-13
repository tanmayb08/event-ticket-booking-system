import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { errorHandler } from '../../src/shared/middleware/error-handler';
import { validate } from '../../src/shared/middleware/validate';

describe('validate middleware', () => {
  const app = express();
  app.use(express.json());
  app.post(
    '/validated',
    validate(z.object({ name: z.string().trim().min(1) })),
    (req, res) => res.status(200).json(req.body),
  );
  app.use(errorHandler);

  it('passes parsed input to the route handler', async () => {
    const response = await request(app)
      .post('/validated')
      .send({ name: '  Asha  ' })
      .expect(200);

    expect(response.body).toEqual({ name: 'Asha' });
  });

  it('returns field-level validation details for invalid input', async () => {
    const response = await request(app)
      .post('/validated')
      .send({ name: '   ' })
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual([
      { field: 'name', message: expect.any(String) },
    ]);
  });
});
