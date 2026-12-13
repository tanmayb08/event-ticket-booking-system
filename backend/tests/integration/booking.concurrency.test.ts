import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { authHeader, createEvent, createUser } from '../helpers/factories';
import { disconnectDb, resetDb } from '../helpers/db';

const app = createApp();

describe('booking concurrency', () => {
  beforeEach(resetDb);
  afterAll(disconnectDb);

  it('allows exactly five of ten bookings for the last five seats', async () => {
    const event = await createEvent({ totalSeats: 5, seatsAvailable: 5 });
    const users = await Promise.all(
      Array.from({ length: 10 }, () => createUser()),
    );

    const responses = await Promise.all(
      users.map((user) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set(authHeader(user))
          .send({ tickets: 1 }),
      ),
    );

    expect(responses.filter((response) => response.status === 201)).toHaveLength(5);
    expect(responses.filter((response) => response.status === 422)).toHaveLength(5);
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).seatsAvailable)
      .toBe(0);
  });

  it('allows only one of two parallel cancellations', async () => {
    const owner = await createUser();
    const event = await createEvent({ totalSeats: 10, seatsAvailable: 10 });
    const booked = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(authHeader(owner))
      .send({ tickets: 1 });

    const responses = await Promise.all([
      request(app)
        .post(`/api/bookings/${booked.body.id}/cancel`)
        .set(authHeader(owner)),
      request(app)
        .post(`/api/bookings/${booked.body.id}/cancel`)
        .set(authHeader(owner)),
    ]);

    expect(responses.filter((response) => response.status === 200)).toHaveLength(1);
    expect(responses.filter((response) => response.status === 409)).toHaveLength(1);
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).seatsAvailable)
      .toBe(10);
  });
});
