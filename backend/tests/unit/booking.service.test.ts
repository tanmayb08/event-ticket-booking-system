import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnprocessableError,
  ValidationError,
} from '../../src/shared/errors';
import { BookingService } from '../../src/modules/bookings/booking.service';
import { FakeEventRepository } from '../helpers/fake-event.repository';
import { FakeBookingRepository } from '../helpers/fake-booking.repository';
import { FixedClock } from '../helpers/fixed-clock';

describe('BookingService', () => {
  const clock = new FixedClock(new Date('2026-06-01T10:00:00Z'));
  let events: FakeEventRepository;
  let bookings: FakeBookingRepository;
  let service: BookingService;

  beforeEach(() => {
    clock.set(new Date('2026-06-01T10:00:00Z'));
    events = new FakeEventRepository();
    bookings = new FakeBookingRepository(events);
    service = new BookingService({ bookings, events, clock });
  });

  async function createEvent(overrides: Record<string, unknown> = {}) {
    return events.create({
      code: 'EVT-001',
      name: 'Aurora',
      venue: 'Lumen',
      category: 'CONCERT',
      dateTime: new Date('2026-08-21T19:30:00Z'),
      priceCents: 4200,
      totalSeats: 10,
      seatsAvailable: 10,
      ...overrides,
    } as never);
  }

  it('books tickets, snapshots price, and decrements seats', async () => {
    const event = await createEvent();
    const booking = await service.book('user-1', event.id, 2);

    expect(booking).toMatchObject({
      userId: 'user-1',
      eventId: event.id,
      tickets: 2,
      unitPriceCents: 4200,
      totalPriceCents: 8400,
      bookedAt: clock.now(),
      status: 'CONFIRMED',
    });
    expect((await events.findById(event.id))?.seatsAvailable).toBe(8);
  });

  it.each([0, -1, 1.5, NaN])('rejects invalid tickets %p defensively', async (tickets) => {
    await expect(service.book('user-1', 'missing', tickets)).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it('rejects insufficient and sold-out seats without changing seats', async () => {
    const event = await createEvent({ seatsAvailable: 2 });
    await expect(service.book('user-1', event.id, 3)).rejects.toBeInstanceOf(
      UnprocessableError,
    );
    expect((await events.findById(event.id))?.seatsAvailable).toBe(2);

    event.seatsAvailable = 0;
    await expect(service.book('user-1', event.id, 1)).rejects.toBeInstanceOf(
      UnprocessableError,
    );
  });

  it('allows the exact seat boundary', async () => {
    const event = await createEvent({ seatsAvailable: 2 });
    await service.book('user-1', event.id, 2);
    expect((await events.findById(event.id))?.seatsAvailable).toBe(0);
  });

  it('rejects missing and started events in the required order', async () => {
    await expect(service.book('user-1', 'missing', 1)).rejects.toBeInstanceOf(
      NotFoundError,
    );

    const event = await createEvent({
      dateTime: new Date('2026-06-01T10:00:00Z'),
      seatsAvailable: 0,
    });
    await expect(service.book('user-1', event.id, 1)).rejects.toMatchObject({
      statusCode: 422,
      message: 'Event has already started',
    });
  });

  it('allows booking one millisecond before start', async () => {
    const event = await createEvent({
      dateTime: new Date(clock.now().getTime() + 1),
    });
    await expect(service.book('user-1', event.id, 1)).resolves.toBeDefined();
  });

  it('enforces ownership, cancellation state, and post-start rules', async () => {
    const event = await createEvent();
    const booking = await service.book('owner', event.id, 2);

    await expect(service.cancel('other', booking.id)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect((await events.findById(event.id))?.seatsAvailable).toBe(8);

    await service.cancel('owner', booking.id);
    await expect(service.cancel('owner', booking.id)).rejects.toBeInstanceOf(
      ConflictError,
    );
    expect((await events.findById(event.id))?.seatsAvailable).toBe(10);

    const futureBooking = await service.book('owner', event.id, 1);
    clock.set(event.dateTime);
    await expect(service.cancel('owner', futureBooking.id)).rejects.toBeInstanceOf(
      UnprocessableError,
    );
  });

  it('returns only caller bookings newest first with canCancel combinations', async () => {
    const future = await createEvent({ code: 'EVT-FUTURE' });
    const first = await service.book('user-1', future.id, 1);
    first.bookedAt = new Date('2026-06-01T09:00:00Z');
    const second = await service.book('user-1', future.id, 1);
    second.bookedAt = new Date('2026-06-01T11:00:00Z');
    await service.book('user-2', future.id, 1);

    const mine = await service.mine('user-1');
    expect(mine.map((booking) => booking.id)).toEqual([second.id, first.id]);
    expect(mine.every((booking) => booking.event.code === 'EVT-FUTURE')).toBe(true);
    expect(mine.every((booking) => booking.canCancel)).toBe(true);

    await service.cancel('user-1', first.id);
    const afterCancel = await service.mine('user-1');
    expect(afterCancel.find((booking) => booking.id === first.id)?.canCancel).toBe(false);

    clock.set(future.dateTime);
    const pastView = await service.mine('user-1');
    expect(pastView.every((booking) => !booking.canCancel)).toBe(true);
  });
});
