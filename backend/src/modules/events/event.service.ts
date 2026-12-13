import type { Clock } from '../../shared/clock';
import type {
  CreateEventInput,
  EventRecord,
  EventRepository,
} from './event.repository';

type EventServiceDependencies = {
  events: EventRepository;
  clock: Clock;
};

export class EventService {
  constructor(private readonly dependencies: EventServiceDependencies) {}

  create(input: CreateEventInput): Promise<EventRecord> {
    return this.dependencies.events.create({
      ...input,
      seatsAvailable: 0,
    });
  }
}
