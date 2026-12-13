import type { BookingStatus } from '@prisma/client';

export interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPriceCents: number;
  totalPriceCents: number;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
}

export interface NewBooking {
  userId: string;
  eventId: string;
  tickets: number;
  unitPriceCents: number;
  totalPriceCents: number;
  bookedAt: Date;
}

export interface BookingWithEvent extends BookingRecord {
  event: {
    name: string;
    venue: string;
    dateTime: Date;
    code: string;
  };
  canCancel: boolean;
}

export interface BookingRepository {
  findById(id: string): Promise<BookingRecord | null>;
  findByUser(userId: string): Promise<BookingWithEvent[]>;
  reserveAndCreate(data: NewBooking): Promise<BookingRecord | null>;
  cancel(id: string, cancelledAt: Date): Promise<BookingRecord | null>;
}
