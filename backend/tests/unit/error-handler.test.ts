import express from 'express';
import type { Request, Response } from 'express';
import request from 'supertest';
import { UnauthorizedError, ValidationError } from '../../src/shared/errors';
import { errorHandler } from '../../src/shared/middleware/error-handler';

describe('errorHandler', () => {
  const app = express();
  app.use(express.json());
  app.get('/validation', (_req, _res, next) => {
    next(new ValidationError('Invalid input', [{ field: 'email', message: 'Required' }]));
  });
  app.get('/unauthorized', (_req, _res, next) => {
    next(new UnauthorizedError('Authentication required'));
  });
  app.get('/unexpected', (_req, _res, next) => {
    next(new Error('Sensitive internal detail'));
  });
  app.post('/malformed-json', (_req, res) => {
    res.sendStatus(204);
  });
  app.use(errorHandler);

  it('formats application errors and includes details when present', async () => {
    const response = await request(app).get('/validation').expect(400);

    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input',
        details: [{ field: 'email', message: 'Required' }],
      },
    });
  });

  it('omits details when an application error has none', async () => {
    const response = await request(app).get('/unauthorized').expect(401);

    expect(response.body).toEqual({
      error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
    });
  });

  it('does not expose unexpected error details', async () => {
    const response = await request(app).get('/unexpected').expect(500);

    expect(response.body).toEqual({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Internal server error',
      },
    });
  });

  it('reports malformed JSON as a client validation error', async () => {
    const response = await request(app)
      .post('/malformed-json')
      .set('Content-Type', 'application/json')
      .send('{"email":')
      .expect(400);

    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid JSON body',
      },
    });
  });

  it('forwards errors when response headers have already been sent', () => {
    const error = new Error('Already sent');
    const next = jest.fn();
    const response = { headersSent: true } as Response;

    errorHandler(error, {} as Request, response, next);

    expect(next).toHaveBeenCalledWith(error);
  });
});
