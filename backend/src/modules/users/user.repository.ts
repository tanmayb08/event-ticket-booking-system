import type { Role } from '@prisma/client';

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

export type NewUser = Pick<UserRecord, 'name' | 'email' | 'passwordHash'> & {
  role?: Role;
};