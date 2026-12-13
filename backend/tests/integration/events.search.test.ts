import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { authHeader, createEvent, createUser } from '../helpers/factories';
import { resetDb, disconnectDb } from '../helpers/db';

const app = createApp();

describe('GET /api/events/search', () => {
  let authorization: string;

  beforeEach(async () => {
    await resetDb();
    const user = await createUser();
    authorization = authHeader(user).Authorization;
  });

  afterAll(disconnectDb);

  const search = (query: Record<string, string>) =>
    request(app).get('/api/events/search').set('Authorization', authorization).query(query);

  it('filters by a case-insensitive partial event name', async () => {
    await createEvent({ name: 'Aurora Music Festival' });
    await createEvent({ name: 'Summer Theatre' });

    const response = await search({ q: 'aUrOrA' });

    expect(response.status).toBe(200);
    expect(response.body.map((event: { name: string }) => event.name)).toEqual([
      'Aurora Music Festival',
    ]);
  });

  it('filters by a case-insensitive partial venue', async () => {
    await createEvent({ venue: 'Lumen Park Arena' });
    await createEvent({ venue: 'Harbor Hall' });

    const response = await search({ venue: 'PARK' });

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].venue).toBe('Lumen Park Arena');
  });

  it('filters by category', async () => {
    await createEvent({ category: 'CONCERT' });
    await createEvent({ category: 'SPORTS' });

    const response = await search({ category: 'SPORTS' });

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].category).toBe('SPORTS');
  });

  it('filters from a start date', async () => {
    await createEvent({ name: 'Before range', dateTime: new Date('2030-06-01T00:00:00Z') });
    await createEvent({ name: 'After range', dateTime: new Date('2030-08-01T00:00:00Z') });

    const response = await search({ from: '2030-07-01T00:00:00Z' });

    expect(response.status).toBe(200);
    expect(response.body.map((event: { name: string }) => event.name)).toEqual(['After range']);
  });

  it('filters through an end date', async () => {
    await createEvent({ name: 'Before range', dateTime: new Date('2030-06-01T00:00:00Z') });
    await createEvent({ name: 'After range', dateTime: new Date('2030-08-01T00:00:00Z') });

    const response = await search({ to: '2030-07-01T00:00:00Z' });

    expect(response.status).toBe(200);
    expect(response.body.map((event: { name: string }) => event.name)).toEqual(['Before range']);
  });

  it('filters between start and end dates', async () => {
    await createEvent({ name: 'Before range', dateTime: new Date('2030-06-01T00:00:00Z') });
    await createEvent({ name: 'Within range', dateTime: new Date('2030-07-15T00:00:00Z') });
    await createEvent({ name: 'After range', dateTime: new Date('2030-08-01T00:00:00Z') });

    const response = await search({
      from: '2030-07-01T00:00:00Z',
      to: '2030-07-31T23:59:59Z',
    });

    expect(response.status).toBe(200);
    expect(response.body.map((event: { name: string }) => event.name)).toEqual(['Within range']);
  });

  it('filters by inclusive minimum and maximum prices in cents', async () => {
    await createEvent({ name: 'Below range', priceCents: 1999 });
    await createEvent({ name: 'Within range', priceCents: 2500 });
    await createEvent({ name: 'Above range', priceCents: 5001 });

    const response = await search({ minPrice: '2000', maxPrice: '5000' });

    expect(response.status).toBe(200);
    expect(response.body.map((event: { name: string }) => event.name)).toEqual(['Within range']);
  });

  it('combines filters with AND semantics', async () => {
    await createEvent({
      name: 'Aurora Music',
      venue: 'Lumen Park',
      category: 'CONCERT',
      priceCents: 4000,
    });
    await createEvent({
      name: 'Aurora Sports',
      venue: 'Lumen Park',
      category: 'SPORTS',
      priceCents: 4000,
    });
    await createEvent({
      name: 'Aurora Music',
      venue: 'Harbor Hall',
      category: 'CONCERT',
      priceCents: 4000,
    });

    const response = await search({
      q: 'aurora',
      venue: 'lumen',
      category: 'CONCERT',
      minPrice: '3000',
      maxPrice: '5000',
    });

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].name).toBe('Aurora Music');
  });

  it('returns an empty array when no events match', async () => {
    await createEvent();

    const response = await search({ q: 'no such event' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
    expect(await prisma.event.count()).toBe(1);
  });

  const invalidRanges: Record<string, string>[] = [
    { from: '2030-08-22T00:00:00Z', to: '2030-08-21T00:00:00Z' },
    { minPrice: '5000', maxPrice: '4999' },
  ];

  it.each(invalidRanges)('rejects invalid search ranges', async (query) => {
    const response = await search(query);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
