import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { seedAdminWithPrisma } from '../../src/modules/users/seed-admin-prisma';
import { resetDb, disconnectDb } from '../helpers/db';
import { createUser, DEFAULT_PASSWORD } from '../helpers/factories';

/**
 * End-to-end tests for /api/auth/* against a real PostgreSQL database.
 * Numbers in brackets (#n) refer to the Phase 2 test list in PLAN.md.
 * Run with `jest --runInBand` so tests do not fight over the same tables.
 */
const app = createApp();

const validBody = { name: 'Asha Rao', email: 'asha@example.com', password: DEFAULT_PASSWORD };

beforeEach(resetDb);
afterAll(disconnectDb);

describe('POST /api/auth/register', () => {
  it('registers a valid user and returns 201 without the password hash (#1)', async () => {
    const res = await request(app).post('/api/auth/register').send(validBody);

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ name: 'Asha Rao', email: 'asha@example.com', role: 'USER' });
    expect(res.body.user.id).toEqual(expect.any(String));
    expect(res.body.user).not.toHaveProperty('passwordHash');
    expect(JSON.stringify(res.body)).not.toContain(DEFAULT_PASSWORD);
  });

  it('stores a bcrypt hash, not the plaintext password (#2)', async () => {
    await request(app).post('/api/auth/register').send(validBody);

    const stored = await prisma.user.findUniqueOrThrow({ where: { email: validBody.email } });
    expect(stored.passwordHash).not.toBe(DEFAULT_PASSWORD);
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$\d{2}\$/);
  });

  it('ignores a role sent in the body and creates a USER (#3)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validBody, role: 'ADMIN' });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('USER');
    const stored = await prisma.user.findUniqueOrThrow({ where: { email: validBody.email } });
    expect(stored.role).toBe('USER');
  });

  it.each([
    ['not an email', 'not-an-email'],
    ['missing @ domain', 'asha@'],
    ['empty', ''],
  ])('rejects an invalid email (%s) with 400 (#4)', async (_label, email) => {
    const res = await request(app).post('/api/auth/register').send({ ...validBody, email });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await prisma.user.count()).toBe(0);
  });

  it('rejects a password shorter than 8 characters with 400 (#5)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validBody, password: 'short1' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await prisma.user.count()).toBe(0);
  });

  it('rejects a missing name with 400 (#6)', async () => {
    const withoutName = { email: validBody.email, password: validBody.password };

    const res = await request(app).post('/api/auth/register').send(withoutName);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a blank name with 400 (#6)', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...validBody, name: '   ' });

    expect(res.status).toBe(400);
  });

  it('rejects an empty body with 400 and field-level details (#4 #5 #6)', async () => {
    const res = await request(app).post('/api/auth/register').send({});

    expect(res.status).toBe(400);
    expect(Array.isArray(res.body.error.details)).toBe(true);
    expect(res.body.error.details.length).toBeGreaterThan(0);
  });

  it('rejects a duplicate email with 409 (#7)', async () => {
    await request(app).post('/api/auth/register').send(validBody);

    const res = await request(app).post('/api/auth/register').send(validBody);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
    expect(await prisma.user.count()).toBe(1);
  });

  it('treats a duplicate email case-insensitively (#7)', async () => {
    await request(app).post('/api/auth/register').send(validBody);

    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validBody, email: 'ASHA@Example.com' });

    expect(res.status).toBe(409);
  });
});

describe('POST /api/auth/login', () => {
  const credentials = { email: 'asha@example.com', password: DEFAULT_PASSWORD };

  beforeEach(async () => {
    await createUser({ name: 'Asha Rao', email: credentials.email });
  });

  it('returns 200 with a token and user for correct credentials (#8)', async () => {
    const res = await request(app).post('/api/auth/login').send(credentials);

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ email: credentials.email, role: 'USER' });
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('logs in regardless of email letter case (#8)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ ...credentials, email: 'ASHA@Example.com' });

    expect(res.status).toBe(200);
  });

  it('returns 401 for a wrong password (#9)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ ...credentials, password: 'WrongPassword1!' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(res.body).not.toHaveProperty('token');
  });

  it('returns 401 for an unknown email with the same message as a wrong password (#10)', async () => {
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ ...credentials, password: 'WrongPassword1!' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: DEFAULT_PASSWORD });

    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body.error.message).toBe(wrongPassword.body.error.message);
  });

  it('returns 400 when email or password is missing', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: credentials.email });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('issues a token with sub, role and an expiry (#11)', async () => {
    const res = await request(app).post('/api/auth/login').send(credentials);

    const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET!) as jwt.JwtPayload;
    expect(decoded.sub).toBe(res.body.user.id);
    expect(decoded.role).toBe('USER');
    expect(decoded.exp).toBeDefined();
    expect(decoded.exp!).toBeGreaterThan(decoded.iat!);
  });

  it('issues a token that works on a protected route (#16)', async () => {
    const login = await request(app).post('/api/auth/login').send(credentials);

    const res = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${login.body.token}`);

    expect(res.status).not.toBe(401);
  });

  it('issues role ADMIN for an admin account (#11)', async () => {
    await createUser({ email: 'admin@example.com', role: 'ADMIN' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: DEFAULT_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('ADMIN');
    const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET!) as jwt.JwtPayload;
    expect(decoded.role).toBe('ADMIN');
  });

  it('seeds an admin that can log in with the configured credentials', async () => {
    await seedAdminWithPrisma(prisma, {
      email: ' Seed.Admin@Example.com ',
      password: DEFAULT_PASSWORD,
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'seed.admin@example.com', password: DEFAULT_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('ADMIN');
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });
});
