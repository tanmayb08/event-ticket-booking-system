import type { Clock } from '../../shared/clock';
import {
  ConflictError,
  NotFoundError,
  UnprocessableError,
  ValidationError,
} from '../../shared/errors';
import type {
  CreateEventInput,
  EventRecord,
  EventRepository,
  EventSearchFilter,
  UpdateEventData,
} from './event.repository';

type EventServiceDependencies = {
  events: EventRepository;
  clock: Clock;
};

export class EventService {
  constructor(private readonly dependencies: EventServiceDependencies) {}

  async create(input: CreateEventInput): Promise<EventRecord> {
    if (input.dateTime <= this.dependencies.clock.now()) {
      throw new ValidationError('Event date must be in the future');
    }

    if (await this.dependencies.events.findByCode(input.code)) {
      throw new ConflictError(`Event code ${input.code} already exists`);
    }

    return this.dependencies.events.create({
      ...input,
      seatsAvailable: input.totalSeats,
    });
  }

  listUpcoming(): Promise<EventRecord[]> {
    return this.dependencies.events.findUpcoming(this.dependencies.clock.now());
  }

  async search(filter: EventSearchFilter): Promise<EventRecord[]> {
    if (filter.from && filter.to && filter.from > filter.to) {
      throw new ValidationError('The from date must not be after the to date');
    }

    if (
      filter.minPrice !== undefined &&
      filter.maxPrice !== undefined &&
      filter.minPrice > filter.maxPrice
    ) {
      throw new ValidationError('The minimum price must not exceed the maximum price');
    }

    return this.dependencies.events.search(filter, this.dependencies.clock.now());
  }

  async update(id: string, input: Partial<CreateEventInput>): Promise<EventRecord> {
    const event = await this.dependencies.events.findById(id);
    if (!event) {
      throw new NotFoundError('Event not found');
    }

    if (input.code && input.code !== event.code) {
      const conflict = await this.dependencies.events.findByCode(input.code);
      if (conflict) {
        throw new ConflictError(`Event code ${input.code} already exists`);
      }
    }

    const bookedCount = event.totalSeats - event.seatsAvailable;
    const totalSeats = input.totalSeats ?? event.totalSeats;
    if (totalSeats < bookedCount) {
      throw new UnprocessableError(
        `Cannot reduce total seats below ${bookedCount} already booked`,
      );
    }

    const updated: UpdateEventData = { ...input };
    if (input.totalSeats !== undefined) {
      updated.seatsAvailable = totalSeats - bookedCount;
    }

    return this.dependencies.events.update(id, updated);
  }

  async delete(id: string): Promise<void> {
    const event = await this.dependencies.events.findById(id);
    if (!event) {
      throw new NotFoundError('Event not found');
    }

    if ((await this.dependencies.events.countBookings(id)) > 0) {
      throw new ConflictError('Event has bookings and cannot be deleted');
    }

    await this.dependencies.events.delete(id);
  }

  async addSeats(id: string, seats: number): Promise<EventRecord> {
    const event = await this.dependencies.events.findById(id);
    if (!event) {
      throw new NotFoundError('Event not found');
    }

    return this.dependencies.events.incrementSeats(id, seats);
  }
}
