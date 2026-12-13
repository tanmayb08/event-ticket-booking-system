import type { PrismaClient } from '@prisma/client';
import type {
  BookingRecord,
  BookingRepository,
  BookingWithEvent,
  NewBooking,
} from './booking.repository';

export class PrismaBookingRepository implements BookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findById(id: string): Promise<BookingRecord | null> {
    return this.prisma.booking.findUnique({ where: { id } });
  }

  async findByUser(userId: string): Promise<BookingWithEvent[]> {
    const bookings = await this.prisma.booking.findMany({
      where: { userId },
      include: {
        event: {
          select: { name: true, venue: true, dateTime: true, code: true },
        },
      },
      orderBy: { bookedAt: 'desc' },
    });
    return bookings.map((booking) => ({
      ...booking,
      canCancel: false,
    }));
  }

  reserveAndCreate(data: NewBooking): Promise<BookingRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.event.updateMany({
        where: { id: data.eventId, seatsAvailable: { gte: data.tickets } },
        data: { seatsAvailable: { decrement: data.tickets } },
      });
      if (result.count !== 1) return null;
      return tx.booking.create({ data });
    });
  }

  cancel(id: string, cancelledAt: Date): Promise<BookingRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.booking.updateMany({
        where: { id, status: 'CONFIRMED' },
        data: { status: 'CANCELLED', cancelledAt },
      });
      if (result.count !== 1) return null;

      const booking = await tx.booking.findUniqueOrThrow({ where: { id } });
      await tx.event.update({
        where: { id: booking.eventId },
        data: { seatsAvailable: { increment: booking.tickets } },
      });
      return booking;
    });
  }
}
