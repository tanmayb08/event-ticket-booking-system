import express, { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createAuthenticate } from '../../src/shared/middleware/authenticate';
import { requireAdmin } from '../../src/shared/middleware/require-admin';
import { errorHandler } from '../../src/shared/middleware/error-handler';
import { JwtTokenService } from '../../src/modules/auth/token.service';

/**
 * Middleware tests run against a tiny throwaway Express app, so they need no database.
 * Numbers in brackets (#n) refer to the Phase 2 test list in PLAN.md.
 */
const SECRET = 'middleware-test-secret';
const tokens = new JwtTokenService({ secret: SECRET, expiresIn: '1h' });

function buildApp() {
  const app = express();
  const authenticate = createAuthenticate(tokens);

  app.get('/protected', authenticate, (req: Request, res: Response) => {
    res.json({ user: req.user });
  });
  app.get('/admin-only', authenticate, requireAdmin, (_req: Request, res: Response) => {
    res.json({ ok: true });
  });
  app.get('/admin-without-auth', requireAdmin, (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.use(errorHandler);
  return app;
}

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('authenticate middleware', () => {
  const app = buildApp();

  it('returns 401 when the Authorization header is missing (#12)', async () => {
    const res = await request(app).get('/protected');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns 401 for a malformed header with no Bearer scheme (#13)', async () => {
    const token = tokens.sign({ sub: 'u1', role: 'USER' });

    const res = await request(app).get('/protected').set('Authorization', token);

    expect(res.status).toBe(401);
  });

  it('returns 401 for a non-Bearer scheme (#13)', async () => {
    const res = await request(app).get('/protected').set('Authorization', 'Basic abc123');

    expect(res.status).toBe(401);
  });

  it('returns 401 for a Bearer header with an empty token (#13)', async () => {
    const res = await request(app).get('/protected').set('Authorization', 'Bearer ');

    expect(res.status).toBe(401);
  });

  it('returns 401 for a token with an invalid signature (#14)', async () => {
    const forged = jwt.sign({ sub: 'u1', role: 'ADMIN' }, 'some-other-secret');

    const res = await request(app).get('/protected').set(bearer(forged));

    expect(res.status).toBe(401);
  });

  it('returns 401 for a garbage token (#14)', async () => {
    const res = await request(app).get('/protected').set(bearer('not.a.jwt'));

    expect(res.status).toBe(401);
  });

  it('returns 401 when a signed token has an invalid payload (#14)', async () => {
    const token = jwt.sign('not-an-object', SECRET);

    const res = await request(app).get('/protected').set(bearer(token));

    expect(res.status).toBe(401);
  });

  it('returns 401 for an expired token (#15)', async () => {
    const expired = jwt.sign({ sub: 'u1', role: 'USER' }, SECRET, { expiresIn: -10 });

    const res = await request(app).get('/protected').set(bearer(expired));

    expect(res.status).toBe(401);
  });

  it('attaches req.user for a valid token (#16)', async () => {
    const token = tokens.sign({ sub: 'user-42', role: 'USER' });

    const res = await request(app).get('/protected').set(bearer(token));

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({ id: 'user-42', role: 'USER' });
  });
});

describe('requireAdmin guard', () => {
  const app = buildApp();

  it('returns 403 for a USER (#17)', async () => {
    const token = tokens.sign({ sub: 'u1', role: 'USER' });

    const res = await request(app).get('/admin-only').set(bearer(token));

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('lets an ADMIN through (#17)', async () => {
    const token = tokens.sign({ sub: 'a1', role: 'ADMIN' });

    const res = await request(app).get('/admin-only').set(bearer(token));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('returns 401 when used without authenticate running first (#17)', async () => {
    const res = await request(app).get('/admin-without-auth');

    expect(res.status).toBe(401);
  });
});
