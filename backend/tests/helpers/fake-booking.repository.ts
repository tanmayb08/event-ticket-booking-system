import type { EventRecord } from '../../src/modules/events/event.repository';
import type {
  BookingRecord,
  BookingRepository,
  BookingWithEvent,
  NewBooking,
} from '../../src/modules/bookings/booking.repository';
import type { FakeEventRepository } from './fake-event.repository';

export class FakeBookingRepository implements BookingRepository {
  readonly bookings: BookingRecord[] = [];

  constructor(private readonly events: FakeEventRepository) {}

  async findById(id: string): Promise<BookingRecord | null> {
    return this.bookings.find((booking) => booking.id === id) ?? null;
  }

  async findByUser(userId: string): Promise<BookingWithEvent[]> {
    const rows: BookingWithEvent[] = [];
    for (const booking of this.bookings
      .filter((item) => item.userId === userId)
      .sort((left, right) => right.bookedAt.getTime() - left.bookedAt.getTime())) {
      const event = await this.events.findById(booking.eventId);
      if (event) rows.push({ ...booking, event: this.toEventFields(event), canCancel: false });
    }
    return rows;
  }

  async reserveAndCreate(data: NewBooking): Promise<BookingRecord | null> {
    const event = await this.events.findById(data.eventId);
    if (!event || event.seatsAvailable < data.tickets) return null;

    event.seatsAvailable -= data.tickets;
    const booking: BookingRecord = {
      id: `booking-${this.bookings.length + 1}`,
      ...data,
      status: 'CONFIRMED',
      cancelledAt: null,
    };
    this.bookings.push(booking);
    return booking;
  }

  async cancel(id: string, cancelledAt: Date): Promise<BookingRecord | null> {
    const booking = await this.findById(id);
    if (!booking || booking.status === 'CANCELLED') return null;

    booking.status = 'CANCELLED';
    booking.cancelledAt = cancelledAt;
    const event = await this.events.findById(booking.eventId);
    if (event) event.seatsAvailable += booking.tickets;
    return booking;
  }

  private toEventFields(event: EventRecord): BookingWithEvent['event'] {
    return {
      name: event.name,
      venue: event.venue,
      dateTime: event.dateTime,
      code: event.code,
    };
  }
}
