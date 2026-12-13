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
