import { afterAll, beforeEach } from '@jest/globals';
import { prisma } from '../src/config/prisma';
import { clearDatabase } from './helpers/db';

beforeEach(async () => {
  await clearDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});
