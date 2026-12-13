import { prisma } from '../../src/config/prisma';

export async function clearDatabase(): Promise<void> {
  await prisma.$executeRaw`TRUNCATE TABLE "Booking", "Event", "User" RESTART IDENTITY CASCADE`;
}
