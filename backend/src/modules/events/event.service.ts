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

  search(_filter: EventSearchFilter): Promise<EventRecord[]> {
    return Promise.resolve([]);
  }
}
