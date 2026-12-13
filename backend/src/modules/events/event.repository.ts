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

export interface EventRepository {
  create(data: NewEvent): Promise<EventRecord>;
  findByCode(code: string): Promise<EventRecord | null>;
  findUpcoming(now: Date): Promise<EventRecord[]>;
}
