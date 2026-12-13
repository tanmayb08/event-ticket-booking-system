import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';
import { Role, User } from '@prisma/client';
import { prisma } from '../../src/config/prisma';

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

/** Builds an Authorization header with a valid token for the given user. */
export function authHeader(user: Pick<User, 'id' | 'role'>): { Authorization: string } {
  const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET!, {
    expiresIn: '1h',
  });
  return { Authorization: `Bearer ${token}` };
}
