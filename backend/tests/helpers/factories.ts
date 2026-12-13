import bcrypt from 'bcrypt';
import type { Event, User } from '@prisma/client';
import { prisma } from '../../src/config/prisma';

let factorySequence = 0;

function nextEmail(): string {
  factorySequence += 1;
  return `user-${factorySequence}@example.com`;
}

export async function createUser(
  overrides: Partial<Pick<User, 'name' | 'email' | 'role'>> = {},
): Promise<User> {
  return prisma.user.create({
    data: {
      name: 'Test User',
      email: nextEmail(),
      passwordHash: await bcrypt.hash('test-password-123', 4),
      ...overrides,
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
  factorySequence += 1;
  return prisma.event.create({
    data: {
      code: `EVT-${factorySequence}`,
      name: 'Test Event',
      venue: 'Test Venue',
      category: 'CONCERT',
      dateTime: new Date(Date.now() + 86_400_000),
      priceCents: 2_500,
      totalSeats: 100,
      seatsAvailable: 100,
      ...overrides,
    },
  });
}

export async function createBooking(
  user: User,
  event: Event,
  tickets = 2,
): Promise<Awaited<ReturnType<typeof prisma.booking.create>>> {
  return prisma.booking.create({
    data: {
      user: { connect: { id: user.id } },
      event: { connect: { id: event.id } },
      tickets,
      unitPriceCents: event.priceCents,
      totalPriceCents: event.priceCents * tickets,
    },
  });
}
