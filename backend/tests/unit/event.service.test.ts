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
});
