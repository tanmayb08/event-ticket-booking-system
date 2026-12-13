import type { Role } from '@prisma/client';
import type { PrismaClient } from '@prisma/client';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
  role: Role;
}

export interface UserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  create(data: NewUser): Promise<UserRecord>;
}

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly client: Pick<PrismaClient, 'user'>) {}

  findByEmail(email: string): Promise<UserRecord | null> {
    return this.client.user.findUnique({ where: { email } });
  }

  create(data: NewUser): Promise<UserRecord> {
    return this.client.user.create({ data });
  }
}

export type NewUser = Pick<UserRecord, 'name' | 'email' | 'passwordHash'> & {
  role?: Role;
};