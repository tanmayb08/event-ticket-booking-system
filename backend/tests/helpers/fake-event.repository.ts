import type {
  EventRecord,
  EventRepository,
  NewEvent,
} from '../../src/modules/events/event.repository';

export class FakeEventRepository implements EventRepository {
  readonly events: EventRecord[] = [];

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
}
