import { ConflictError, ValidationError } from '../../src/shared/errors';
import { EventService } from '../../src/modules/events/event.service';
import { FakeEventRepository } from '../helpers/fake-event.repository';
import { FixedClock } from '../helpers/fixed-clock';

describe('EventService.create', () => {
  const clock = new FixedClock(new Date('2026-06-01T10:00:00Z'));
  let events: FakeEventRepository;
  let service: EventService;

  const input = {
    code: 'EVT-001',
    name: 'Aurora Festival',
    venue: 'Lumen Park',
    category: 'CONCERT',
    dateTime: new Date('2026-08-21T19:30:00Z'),
    priceCents: 4200,
    totalSeats: 100,
  };

  beforeEach(() => {
    events = new FakeEventRepository();
    service = new EventService({ events, clock });
  });

  it('sets seatsAvailable equal to totalSeats', async () => {
    const event = await service.create(input);

    expect(event.seatsAvailable).toBe(100);
  });

  it('rejects a duplicate event code', async () => {
    await service.create(input);

    await expect(service.create(input)).rejects.toBeInstanceOf(ConflictError);
  });

  it('rejects an event date that is not in the future', async () => {
    await expect(
      service.create({ ...input, dateTime: new Date('2026-05-31T23:59:59Z') }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('lists only upcoming events in date order using the injected clock', async () => {
    const later = await events.create({
      ...input,
      code: 'EVT-LATE',
      dateTime: new Date('2026-08-21T19:30:00Z'),
      seatsAvailable: input.totalSeats,
    });
    const past = await events.create({
      ...input,
      code: 'EVT-PAST',
      dateTime: new Date('2026-05-31T19:30:00Z'),
      seatsAvailable: input.totalSeats,
    });
    const earlier = await events.create({
      ...input,
      code: 'EVT-EARLY',
      dateTime: new Date('2026-07-21T19:30:00Z'),
      seatsAvailable: input.totalSeats,
    });

    const upcoming = await service.listUpcoming();

    expect(upcoming.map((event) => event.id)).toEqual([earlier.id, later.id]);
    expect(upcoming).not.toContain(past);
    expect(events.lastUpcomingAt).toEqual(clock.now());
  });

  it('rejects a search range where from is after to', async () => {
    await expect(
      service.search({
        from: new Date('2026-08-22T00:00:00Z'),
        to: new Date('2026-08-21T00:00:00Z'),
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects a search range where minPrice exceeds maxPrice', async () => {
    await expect(
      service.search({ minPrice: 5000, maxPrice: 4999 }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

describe('EventService.update', () => {
  const clock = new FixedClock(new Date('2026-06-01T10:00:00Z'));
  let events: FakeEventRepository;
  let service: EventService;
  const input = {
    code: 'EVT-001',
    name: 'Aurora Festival',
    venue: 'Lumen Park',
    category: 'CONCERT',
    dateTime: new Date('2026-08-21T19:30:00Z'),
    priceCents: 4200,
    totalSeats: 100,
  };

  beforeEach(() => {
    events = new FakeEventRepository();
    service = new EventService({ events, clock });
  });

  it('updates supplied event fields', async () => {
    const event = await events.create({ ...input, seatsAvailable: 80 });

    const updated = await service.update(event.id, { name: 'Aurora Live' });

    expect(updated.name).toBe('Aurora Live');
  });

  it('rejects a code already used by another event but allows its own code', async () => {
    const first = await events.create({ ...input, seatsAvailable: 100 });
    await events.create({ ...input, code: 'EVT-002', seatsAvailable: 100 });

    await expect(service.update(first.id, { code: 'EVT-002' })).rejects.toBeInstanceOf(
      ConflictError,
    );
    await expect(service.update(first.id, { code: first.code })).resolves.toMatchObject({
      code: first.code,
    });
  });

  it('rejects reducing total seats below the number already booked', async () => {
    const event = await events.create({ ...input, seatsAvailable: 80 });

    await expect(service.update(event.id, { totalSeats: 19 })).rejects.toMatchObject({
      statusCode: 422,
      code: 'UNPROCESSABLE',
    });
  });

  it('recomputes available seats when total seats change', async () => {
    const event = await events.create({ ...input, seatsAvailable: 80 });

    const updated = await service.update(event.id, { totalSeats: 120 });

    expect(updated.totalSeats).toBe(120);
    expect(updated.seatsAvailable).toBe(100);
  });

  it('returns not found for an unknown event', async () => {
    await expect(service.update('missing', { name: 'Changed' })).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    });
  });
});

describe('EventService.delete', () => {
  const clock = new FixedClock(new Date('2026-06-01T10:00:00Z'));
  let events: FakeEventRepository;
  let service: EventService;
  const input = {
    code: 'EVT-001',
    name: 'Aurora Festival',
    venue: 'Lumen Park',
    category: 'CONCERT',
    dateTime: new Date('2026-08-21T19:30:00Z'),
    priceCents: 4200,
    totalSeats: 100,
  };

  beforeEach(() => {
    events = new FakeEventRepository();
    service = new EventService({ events, clock });
  });

  it('deletes an event with no bookings', async () => {
    const event = await events.create({ ...input, seatsAvailable: input.totalSeats });

    await service.delete(event.id);

    expect(await events.findById(event.id)).toBeNull();
  });

  it('rejects deleting an event with bookings', async () => {
    const event = await events.create({ ...input, seatsAvailable: input.totalSeats });
    events.bookingCounts.set(event.id, 1);

    await expect(service.delete(event.id)).rejects.toBeInstanceOf(ConflictError);
  });

  it('returns not found when deleting an unknown event', async () => {
    await expect(service.delete('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    });
  });
});

describe('EventService.addSeats', () => {
  const clock = new FixedClock(new Date('2026-06-01T10:00:00Z'));
  let events: FakeEventRepository;
  let service: EventService;
  const input = {
    code: 'EVT-001',
    name: 'Aurora Festival',
    venue: 'Lumen Park',
    category: 'CONCERT',
    dateTime: new Date('2026-08-21T19:30:00Z'),
    priceCents: 4200,
    totalSeats: 100,
  };

  beforeEach(() => {
    events = new FakeEventRepository();
    service = new EventService({ events, clock });
  });

  it('increases total and available seats by the requested amount', async () => {
    const event = await events.create({ ...input, seatsAvailable: 80 });

    const updated = await service.addSeats(event.id, 25);

    expect(updated.totalSeats).toBe(125);
    expect(updated.seatsAvailable).toBe(105);
  });

  it('returns not found for an unknown event', async () => {
    await expect(service.addSeats('missing', 5)).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    });
  });
});
