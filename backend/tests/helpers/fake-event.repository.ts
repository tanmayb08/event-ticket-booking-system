import type {
  EventRecord,
  EventRepository,
  EventSearchFilter,
  NewEvent,
} from '../../src/modules/events/event.repository';

export class FakeEventRepository implements EventRepository {
  readonly events: EventRecord[] = [];
  lastUpcomingAt: Date | null = null;

  async create(data: NewEvent): Promise<EventRecord> {
    const event: EventRecord = {
      id: `event-${this.events.length + 1}`,
      ...data,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    };
    this.events.push(event);
    return event;
  }

  async findByCode(code: string): Promise<EventRecord | null> {
    return this.events.find((event) => event.code === code) ?? null;
  }

  async findUpcoming(now: Date): Promise<EventRecord[]> {
    this.lastUpcomingAt = now;
    return this.events
      .filter((event) => event.dateTime > now)
      .sort((left, right) => left.dateTime.getTime() - right.dateTime.getTime());
  }

  async search(_filter: EventSearchFilter, _now: Date): Promise<EventRecord[]> {
    return [];
  }
}
