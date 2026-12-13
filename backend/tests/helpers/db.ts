import { prisma } from '../../src/config/prisma';

/** Empties every table so each integration test starts from a clean slate. */
export async function resetDb(): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "Booking", "Event", "User" RESTART IDENTITY CASCADE',
  );
}

export const clearDatabase = resetDb;

export async function disconnectDb(): Promise<void> {
  await prisma.$disconnect();
}
