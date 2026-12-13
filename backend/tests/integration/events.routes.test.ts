import type { Event, User } from '@prisma/client';
import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import {
  authHeader,
  createEvent,
  createUser,
} from '../helpers/factories';
import { disconnectDb, resetDb } from '../helpers/db';

const app = createApp();

const eventInput = {
  code: 'EVT-3000',
  name: 'Aurora Festival',
  venue: 'Lumen Park',
  category: 'CONCERT',
  dateTime: '2030-08-21T19:30:00.000Z',
  priceCents: 4200,
  totalSeats: 100,
};

async function addBooking(event: Event, user: User, tickets = 20): Promise<void> {
  await prisma.booking.create({
    data: {
      userId: user.id,
      eventId: event.id,
      tickets,
      unitPriceCents: event.priceCents,
      totalPriceCents: event.priceCents * tickets,
    },
  });
}

describe('/api/events routes', () => {
  let admin: User;
  let user: User;

  beforeEach(async () => {
    await resetDb();
    admin = await createUser({ role: 'ADMIN' });
    user = await createUser();
  });

  afterAll(disconnectDb);

  describe('POST /api/events', () => {
    it('allows admins to create an event with all seats available', async () => {
      const response = await request(app)
        .post('/api/events')
        .set(authHeader(admin))
        .send(eventInput);

      expect(response.status).toBe(201);
      expect(response.body.seatsAvailable).toBe(eventInput.totalSeats);
      expect(response.body).toMatchObject({
        code: eventInput.code,
        name: eventInput.name,
        priceCents: eventInput.priceCents,
      });
    });

    it('requires authentication and admin privileges', async () => {
      const anonymous = await request(app).post('/api/events').send(eventInput);
      const regularUser = await request(app)
        .post('/api/events')
        .set(authHeader(user))
        .send(eventInput);

      expect(anonymous.status).toBe(401);
      expect(regularUser.status).toBe(403);
    });

    it('returns 409 for a duplicate event code', async () => {
      await request(app).post('/api/events').set(authHeader(admin)).send(eventInput);

      const response = await request(app)
        .post('/api/events')
        .set(authHeader(admin))
        .send(eventInput);

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('CONFLICT');
      expect(response.body.error.message).toContain(eventInput.code);
    });

    const invalidBodies: Array<[string, Record<string, unknown>]> = [
      ['missing fields', {}],
      ['negative price', { ...eventInput, priceCents: -1 }],
      ['fractional price', { ...eventInput, priceCents: 100.5 }],
      ['zero capacity', { ...eventInput, totalSeats: 0 }],
      ['fractional capacity', { ...eventInput, totalSeats: 1.5 }],
      ['invalid date', { ...eventInput, dateTime: 'not-a-date' }],
      ['unknown category', { ...eventInput, category: 'FESTIVAL' }],
    ];

    it.each(invalidBodies)('rejects %s with validation details', async (_label, body) => {
      const response = await request(app)
        .post('/api/events')
        .set(authHeader(admin))
        .send(body);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.details.length).toBeGreaterThan(0);
    });

    it('rejects a past event date', async () => {
      const response = await request(app)
        .post('/api/events')
        .set(authHeader(admin))
        .send({ ...eventInput, dateTime: '2020-01-01T00:00:00.000Z' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/events', () => {
    it('requires authentication', async () => {
      const response = await request(app).get('/api/events');

      expect(response.status).toBe(401);
    });

    it('returns only upcoming events in ascending date order', async () => {
      await createEvent({ name: 'Later', dateTime: new Date('2030-09-01T00:00:00Z') });
      await createEvent({ name: 'Past', dateTime: new Date('2020-01-01T00:00:00Z') });
      await createEvent({ name: 'Earlier', dateTime: new Date('2030-07-01T00:00:00Z') });

      const response = await request(app)
        .get('/api/events')
        .set(authHeader(user));

      expect(response.status).toBe(200);
      expect(response.body.map((event: { name: string }) => event.name)).toEqual([
        'Earlier',
        'Later',
      ]);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('allows admins to update event fields', async () => {
      const event = await createEvent();

      const response = await request(app)
        .put(`/api/events/${event.id}`)
        .set(authHeader(admin))
        .send({ name: 'Aurora Live', totalSeats: 120 });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        name: 'Aurora Live',
        totalSeats: 120,
        seatsAvailable: 120,
      });
    });

    it('rejects a code owned by another event but allows keeping its own code', async () => {
      const first = await createEvent({ code: 'EVT-FIRST' });
      await createEvent({ code: 'EVT-SECOND' });

      const conflict = await request(app)
        .put(`/api/events/${first.id}`)
        .set(authHeader(admin))
        .send({ code: 'EVT-SECOND' });
      const unchanged = await request(app)
        .put(`/api/events/${first.id}`)
        .set(authHeader(admin))
        .send({ code: 'EVT-FIRST' });

      expect(conflict.status).toBe(409);
      expect(unchanged.status).toBe(200);
      expect(unchanged.body.code).toBe('EVT-FIRST');
    });

    it('does not reduce total seats below the number booked', async () => {
      const event = await createEvent({ seatsAvailable: 80 });
      await addBooking(event, user);

      const response = await request(app)
        .put(`/api/events/${event.id}`)
        .set(authHeader(admin))
        .send({ totalSeats: 19 });

      expect(response.status).toBe(422);
      expect(response.body.error.code).toBe('UNPROCESSABLE');
    });

    it('recomputes available seats while preserving booked seats', async () => {
      const event = await createEvent({ seatsAvailable: 80 });
      await addBooking(event, user);

      const response = await request(app)
        .put(`/api/events/${event.id}`)
        .set(authHeader(admin))
        .send({ totalSeats: 120 });

      expect(response.status).toBe(200);
      expect(response.body.totalSeats).toBe(120);
      expect(response.body.seatsAvailable).toBe(100);
    });

    it('returns 404 for an unknown event and 403 for a regular user', async () => {
      const missing = await request(app)
        .put('/api/events/missing')
        .set(authHeader(admin))
        .send({ name: 'Updated' });
      const forbidden = await request(app)
        .put('/api/events/not-used')
        .set(authHeader(user))
        .send({ name: 'Updated' });

      expect(missing.status).toBe(404);
      expect(forbidden.status).toBe(403);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('deletes an event with no bookings', async () => {
      const event = await createEvent();

      const response = await request(app)
        .delete(`/api/events/${event.id}`)
        .set(authHeader(admin));

      expect(response.status).toBe(204);
      expect(await prisma.event.findUnique({ where: { id: event.id } })).toBeNull();
    });

    it('rejects deleting an event with bookings', async () => {
      const event = await createEvent();
      await addBooking(event, user);

      const response = await request(app)
        .delete(`/api/events/${event.id}`)
        .set(authHeader(admin));

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('CONFLICT');
    });

    it('returns 404 for an unknown event', async () => {
      const response = await request(app)
        .delete('/api/events/missing')
        .set(authHeader(admin));

      expect(response.status).toBe(404);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it.each([0, -1, 1.5, '5'])('rejects invalid seats value %p', async (seats) => {
      const event = await createEvent();

      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set(authHeader(admin))
        .send({ seats });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('atomically increases total and available seats', async () => {
      const event = await createEvent({ seatsAvailable: 80 });

      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set(authHeader(admin))
        .send({ seats: 25 });

      expect(response.status).toBe(200);
      expect(response.body.totalSeats).toBe(125);
      expect(response.body.seatsAvailable).toBe(105);
    });

    it('requires an admin and returns 404 for an unknown event', async () => {
      const event = await createEvent();
      const forbidden = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set(authHeader(user))
        .send({ seats: 5 });
      const missing = await request(app)
        .post('/api/events/missing/add-seats')
        .set(authHeader(admin))
        .send({ seats: 5 });

      expect(forbidden.status).toBe(403);
      expect(missing.status).toBe(404);
    });
  });
});
