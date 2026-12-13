import type { Clock } from '../../shared/clock';
import { ConflictError, ValidationError } from '../../shared/errors';
import type {
  CreateEventInput,
  EventRecord,
  EventRepository,
  EventSearchFilter,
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

  update(_id: string, _input: Partial<CreateEventInput>): Promise<EventRecord> {
    return Promise.reject(new Error('not implemented'));
  }
}
