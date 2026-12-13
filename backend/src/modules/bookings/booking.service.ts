import type { Clock } from '../../shared/clock';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnprocessableError,
  ValidationError,
} from '../../shared/errors';
import type { EventRepository } from '../events/event.repository';
import type {
  BookingRecord,
  BookingRepository,
  BookingWithEvent,
} from './booking.repository';

type BookingServiceDependencies = {
  bookings: BookingRepository;
  events: EventRepository;
  clock: Clock;
};

export class BookingService {
  constructor(private readonly dependencies: BookingServiceDependencies) {}

  async book(userId: string, eventId: string, tickets: number): Promise<BookingRecord> {
    if (!Number.isInteger(tickets) || tickets < 1) {
      throw new ValidationError('Tickets must be a positive integer');
    }

    const event = await this.dependencies.events.findById(eventId);
    if (!event) {
      throw new NotFoundError('Event not found');
    }
    if (event.dateTime <= this.dependencies.clock.now()) {
      throw new UnprocessableError('Event has already started');
    }
    if (tickets > event.seatsAvailable) {
      throw new UnprocessableError(`Only ${event.seatsAvailable} seats available`);
    }

    const booking = await this.dependencies.bookings.reserveAndCreate({
      userId,
      eventId,
      tickets,
      unitPriceCents: event.priceCents,
      totalPriceCents: event.priceCents * tickets,
      bookedAt: this.dependencies.clock.now(),
    });
    if (!booking) {
      throw new UnprocessableError(`Only ${event.seatsAvailable} seats available`);
    }
    return booking;
  }

  async cancel(userId: string, bookingId: string): Promise<BookingRecord> {
    const booking = await this.dependencies.bookings.findById(bookingId);
    if (!booking) {
      throw new NotFoundError('Booking not found');
    }
    if (booking.userId !== userId) {
      throw new ForbiddenError('Not your booking');
    }
    if (booking.status === 'CANCELLED') {
      throw new ConflictError('Booking already cancelled');
    }

    const event = await this.dependencies.events.findById(booking.eventId);
    if (event && event.dateTime <= this.dependencies.clock.now()) {
      throw new UnprocessableError('Cannot cancel after the event has started');
    }

    const cancelled = await this.dependencies.bookings.cancel(
      bookingId,
      this.dependencies.clock.now(),
    );
    if (!cancelled) {
      throw new ConflictError('Booking already cancelled');
    }
    return cancelled;
  }

  async mine(userId: string): Promise<BookingWithEvent[]> {
    const bookings = await this.dependencies.bookings.findByUser(userId);
    const now = this.dependencies.clock.now();
    return bookings.map((booking) => ({
      ...booking,
      canCancel: booking.status === 'CONFIRMED' && booking.event.dateTime > now,
    }));
  }
}
