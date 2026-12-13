import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';
import { Role, User } from '@prisma/client';
import { Event } from '@prisma/client';
import { prisma } from '../../src/config/prisma';
import type { Booking, BookingStatus } from '@prisma/client';

export const DEFAULT_PASSWORD = 'Password123!';

/** Inserts a user straight into the DB (low bcrypt cost keeps tests fast). */
export async function createUser(
  overrides: Partial<{ name: string; email: string; role: Role; password: string }> = {},
): Promise<User> {
  return prisma.user.create({
    data: {
      name: overrides.name ?? 'Test User',
      email: overrides.email ?? `user-${randomUUID()}@example.com`,
      passwordHash: await bcrypt.hash(overrides.password ?? DEFAULT_PASSWORD, 4),
      role: overrides.role ?? 'USER',
    },
  });
}

export async function createEvent(
  overrides: Partial<
    Pick<
      Event,
      | 'code'
      | 'name'
      | 'venue'
      | 'category'
      | 'dateTime'
      | 'priceCents'
      | 'totalSeats'
      | 'seatsAvailable'
    >
  > = {},
): Promise<Event> {
  return prisma.event.create({
    data: {
      code: overrides.code ?? `EVT-${randomUUID()}`,
      name: overrides.name ?? 'Aurora Festival',
      venue: overrides.venue ?? 'Lumen Park',
      category: overrides.category ?? 'CONCERT',
      dateTime: overrides.dateTime ?? new Date('2030-08-21T19:30:00Z'),
      priceCents: overrides.priceCents ?? 4200,
      totalSeats: overrides.totalSeats ?? 100,
      seatsAvailable: overrides.seatsAvailable ?? overrides.totalSeats ?? 100,
    },
  });
}

export async function createBooking(
  overrides: Partial<{
    userId: string;
    eventId: string;
    tickets: number;
    unitPriceCents: number;
    totalPriceCents: number;
    status: BookingStatus;
  }> = {},
): Promise<Booking> {
  if (!overrides.userId || !overrides.eventId) {
    throw new Error('createBooking requires userId and eventId');
  }
  const tickets = overrides.tickets ?? 1;
  const unitPriceCents = overrides.unitPriceCents ?? 4200;
  return prisma.booking.create({
    data: {
      userId: overrides.userId,
      eventId: overrides.eventId,
      tickets,
      unitPriceCents,
      totalPriceCents: overrides.totalPriceCents ?? unitPriceCents * tickets,
      status: overrides.status ?? 'CONFIRMED',
    },
  });
}

/** Builds an Authorization header with a valid token for the given user. */
export function authHeader(user: Pick<User, 'id' | 'role'>): { Authorization: string } {
  const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET!, {
    expiresIn: '1h',
  });
  return { Authorization: `Bearer ${token}` };
}
