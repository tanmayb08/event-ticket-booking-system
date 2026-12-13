import { Prisma } from '@prisma/client';
import type { PrismaClient } from '@prisma/client';
import { ConflictError, NotFoundError } from '../../shared/errors';
import type {
  EventRecord,
  EventRepository,
  EventSearchFilter,
  NewEvent,
  UpdateEventData,
} from './event.repository';

type EventClient = Pick<PrismaClient, 'event' | 'booking'>;

export class PrismaEventRepository implements EventRepository {
  constructor(private readonly client: EventClient) {}

  async create(data: NewEvent): Promise<EventRecord> {
    try {
      return await this.client.event.create({ data });
    } catch (error) {
      if (this.isKnownRequestError(error, 'P2002')) {
        throw new ConflictError(`Event code ${data.code} already exists`);
      }
      throw error;
    }
  }

  findById(id: string): Promise<EventRecord | null> {
    return this.client.event.findUnique({ where: { id } });
  }

  findByCode(code: string): Promise<EventRecord | null> {
    return this.client.event.findUnique({ where: { code } });
  }

  findUpcoming(now: Date): Promise<EventRecord[]> {
    return this.client.event.findMany({
      where: { dateTime: { gt: now } },
      orderBy: { dateTime: 'asc' },
    });
  }

  search(filter: EventSearchFilter, now: Date): Promise<EventRecord[]> {
    const dateTime: Prisma.DateTimeFilter = { gt: now };
    if (filter.from) dateTime.gte = filter.from;
    if (filter.to) dateTime.lte = filter.to;

    const priceCents: Prisma.IntFilter = {};
    if (filter.minPrice !== undefined) priceCents.gte = filter.minPrice;
    if (filter.maxPrice !== undefined) priceCents.lte = filter.maxPrice;

    const where: Prisma.EventWhereInput = {
      dateTime,
      ...(filter.q
        ? { name: { contains: filter.q, mode: 'insensitive' } }
        : {}),
      ...(filter.venue
        ? { venue: { contains: filter.venue, mode: 'insensitive' } }
        : {}),
      ...(filter.category ? { category: filter.category } : {}),
      ...(filter.minPrice !== undefined || filter.maxPrice !== undefined
        ? { priceCents }
        : {}),
    };
    const page = filter.page ?? 1;
    const limit = filter.limit ?? 20;

    return this.client.event.findMany({
      where,
      orderBy: { dateTime: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    });
  }

  async update(id: string, data: UpdateEventData): Promise<EventRecord> {
    try {
      return await this.client.event.update({ where: { id }, data });
    } catch (error) {
      this.throwForWriteError(error, 'Event');
    }
  }

  async delete(id: string): Promise<void> {
    try {
      await this.client.event.delete({ where: { id } });
    } catch (error) {
      if (this.isKnownRequestError(error, 'P2025')) {
        throw new NotFoundError('Event not found');
      }
      if (this.isKnownRequestError(error, 'P2003')) {
        throw new ConflictError('Event has bookings and cannot be deleted');
      }
      throw error;
    }
  }

  countBookings(eventId: string): Promise<number> {
    return this.client.booking.count({ where: { eventId } });
  }

  async incrementSeats(id: string, seats: number): Promise<EventRecord> {
    try {
      return await this.client.event.update({
        where: { id },
        data: {
          totalSeats: { increment: seats },
          seatsAvailable: { increment: seats },
        },
      });
    } catch (error) {
      this.throwForWriteError(error, 'Event');
    }
  }

  private throwForWriteError(error: unknown, resource: string): never {
    if (this.isKnownRequestError(error, 'P2025')) {
      throw new NotFoundError(`${resource} not found`);
    }
    if (this.isKnownRequestError(error, 'P2002')) {
      throw new ConflictError('Event code already exists');
    }
    throw error;
  }

  private isKnownRequestError(error: unknown, code: string): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === code
    );
  }
}
