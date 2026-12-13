import type {
  EventRecord,
  EventRepository,
  EventSearchFilter,
  NewEvent,
  UpdateEventData,
} from '../../src/modules/events/event.repository';

export class FakeEventRepository implements EventRepository {
  readonly events: EventRecord[] = [];
  readonly bookingCounts = new Map<string, number>();
  lastUpcomingAt: Date | null = null;
  lastSearchFilter: EventSearchFilter | null = null;
  lastSearchAt: Date | null = null;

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

  async findById(id: string): Promise<EventRecord | null> {
    return this.events.find((event) => event.id === id) ?? null;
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

  async search(filter: EventSearchFilter, now: Date): Promise<EventRecord[]> {
    this.lastSearchFilter = filter;
    this.lastSearchAt = now;
    return [];
  }

  async update(id: string, data: UpdateEventData): Promise<EventRecord> {
    const event = await this.findById(id);
    if (!event) throw new Error('Event not found');
    Object.assign(event, data);
    return event;
  }

  async delete(id: string): Promise<void> {
    const index = this.events.findIndex((event) => event.id === id);
    if (index < 0) throw new Error('Event not found');
    this.events.splice(index, 1);
  }

  async countBookings(eventId: string): Promise<number> {
    return this.bookingCounts.get(eventId) ?? 0;
  }

  async incrementSeats(id: string, seats: number): Promise<EventRecord> {
    const event = await this.findById(id);
    if (!event) throw new Error('Event not found');
    event.totalSeats += seats;
    event.seatsAvailable += seats;
    return event;
  }
}
