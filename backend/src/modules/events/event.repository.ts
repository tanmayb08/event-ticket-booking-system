export interface EventRecord {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  priceCents: number;
  totalSeats: number;
  seatsAvailable: number;
  createdAt: Date;
  updatedAt: Date;
}

export type CreateEventInput = Omit<
  EventRecord,
  'id' | 'seatsAvailable' | 'createdAt' | 'updatedAt'
>;

export type NewEvent = CreateEventInput & Pick<EventRecord, 'seatsAvailable'>;

export type UpdateEventData = Partial<CreateEventInput> & {
  seatsAvailable?: number;
};

export interface EventSearchFilter {
  q?: string;
  venue?: string;
  category?: string;
  from?: Date;
  to?: Date;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  limit?: number;
}

export interface EventRepository {
  create(data: NewEvent): Promise<EventRecord>;
  findById(id: string): Promise<EventRecord | null>;
  findByCode(code: string): Promise<EventRecord | null>;
  findUpcoming(now: Date): Promise<EventRecord[]>;
  search(filter: EventSearchFilter, now: Date): Promise<EventRecord[]>;
  update(id: string, data: UpdateEventData): Promise<EventRecord>;
  delete(id: string): Promise<void>;
  countBookings(eventId: string): Promise<number>;
  incrementSeats(id: string, seats: number): Promise<EventRecord>;
}
