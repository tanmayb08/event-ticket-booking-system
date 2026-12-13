import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { authHeader, createBooking, createEvent, createUser } from '../helpers/factories';
import { disconnectDb, resetDb } from '../helpers/db';

const app = createApp();

describe('/api booking routes', () => {
  beforeEach(resetDb);
  afterAll(disconnectDb);

  it('requires authentication to book', async () => {
    const event = await createEvent();
    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .send({ tickets: 1 });
    expect(response.status).toBe(401);
  });

  it.each([0, -1, 1.5, '2', null])(
    'rejects invalid ticket count %p without changing seats',
    async (tickets) => {
      const user = await createUser();
      const event = await createEvent({ seatsAvailable: 5, totalSeats: 5 });
      const body = tickets === null ? {} : { tickets };

      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set(authHeader(user))
        .send(body);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).seatsAvailable)
        .toBe(5);
    },
  );

  it('books seats and snapshots prices', async () => {
    const user = await createUser();
    const event = await createEvent({ priceCents: 4200, seatsAvailable: 10 });

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(authHeader(user))
      .send({ tickets: 2 });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      userId: user.id,
      eventId: event.id,
      tickets: 2,
      unitPriceCents: 4200,
      totalPriceCents: 8400,
      status: 'CONFIRMED',
    });
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).seatsAvailable)
      .toBe(8);

    await prisma.event.update({
      where: { id: event.id },
      data: { priceCents: 9900 },
    });
    const mine = await request(app)
      .get('/api/bookings/me')
      .set(authHeader(user));
    expect(mine.body[0].unitPriceCents).toBe(4200);
    expect(mine.body[0].totalPriceCents).toBe(8400);
  });

  it('rejects insufficient seats and past events', async () => {
    const user = await createUser();
    const small = await createEvent({ seatsAvailable: 2, totalSeats: 2 });
    const tooMany = await request(app)
      .post(`/api/events/${small.id}/book`)
      .set(authHeader(user))
      .send({ tickets: 3 });
    expect(tooMany.status).toBe(422);
    expect((await prisma.event.findUniqueOrThrow({ where: { id: small.id } })).seatsAvailable)
      .toBe(2);

    const past = await createEvent({ dateTime: new Date('2020-01-01T00:00:00Z') });
    const old = await request(app)
      .post(`/api/events/${past.id}/book`)
      .set(authHeader(user))
      .send({ tickets: 1 });
    expect(old.status).toBe(422);
  });

  it('cancels a booking and restores seats exactly once', async () => {
    const user = await createUser();
    const event = await createEvent({ seatsAvailable: 10 });
    const booked = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(authHeader(user))
      .send({ tickets: 3 });

    const cancelled = await request(app)
      .post(`/api/bookings/${booked.body.id}/cancel`)
      .set(authHeader(user));
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe('CANCELLED');
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).seatsAvailable)
      .toBe(10);

    const second = await request(app)
      .post(`/api/bookings/${booked.body.id}/cancel`)
      .set(authHeader(user));
    expect(second.status).toBe(409);
  });

  it('returns 404 for missing booking and 403 for another owner', async () => {
    const owner = await createUser();
    const other = await createUser();
    const event = await createEvent();
    const booking = await createBooking({ userId: owner.id, eventId: event.id });

    const missing = await request(app)
      .post('/api/bookings/missing/cancel')
      .set(authHeader(owner));
    const forbidden = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set(authHeader(other));

    expect(missing.status).toBe(404);
    expect(forbidden.status).toBe(403);
  });

  it('rejects cancellation after start', async () => {
    const owner = await createUser();
    const event = await createEvent({ dateTime: new Date('2020-01-01T00:00:00Z') });
    const booking = await createBooking({ userId: owner.id, eventId: event.id });

    const response = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set(authHeader(owner));
    expect(response.status).toBe(422);
  });

  it('isolates bookings, orders newest first, and includes event and canCancel fields', async () => {
    const firstUser = await createUser();
    const secondUser = await createUser();
    const event = await createEvent();

    await createBooking({ userId: firstUser.id, eventId: event.id, tickets: 1 });
    await createBooking({ userId: firstUser.id, eventId: event.id, tickets: 2 });
    await createBooking({ userId: secondUser.id, eventId: event.id, tickets: 3 });

    const mine = await request(app)
      .get('/api/bookings/me')
      .set(authHeader(firstUser));
    const theirs = await request(app)
      .get('/api/bookings/me')
      .set(authHeader(secondUser));

    expect(mine.status).toBe(200);
    expect(mine.body).toHaveLength(2);
    expect(theirs.body).toHaveLength(1);
    expect(mine.body[0].bookedAt >= mine.body[1].bookedAt).toBe(true);
    expect(mine.body[0]).toMatchObject({
      event: {
        name: event.name,
        venue: event.venue,
        code: event.code,
      },
      canCancel: true,
    });
  });

  it('sets canCancel false for cancelled and past bookings', async () => {
    const user = await createUser();
    const future = await createEvent();
    const cancelled = await createBooking({
      userId: user.id,
      eventId: future.id,
      status: 'CANCELLED',
    });
    const past = await createEvent({ dateTime: new Date('2020-01-01T00:00:00Z') });
    await createBooking({ userId: user.id, eventId: past.id });

    const mine = await request(app)
      .get('/api/bookings/me')
      .set(authHeader(user));
    expect(mine.body.find((booking: { id: string }) => booking.id === cancelled.id).canCancel)
      .toBe(false);
    expect(mine.body.find((booking: { event: { code: string } }) => booking.event.code === past.code).canCancel)
      .toBe(false);
  });
});
