import type { PasswordHasher } from '../auth/password-hasher';
import type { UserRepository } from './user.repository';

type SeedAdminDependencies = {
  users: UserRepository;
  hasher: PasswordHasher;
};

type AdminCredentials = {
  email: string;
  password: string;
};

export async function seedAdmin(
  { users, hasher }: SeedAdminDependencies,
  credentials: AdminCredentials,
): Promise<void> {
  const email = credentials.email.trim().toLowerCase();
  if (await users.findByEmail(email)) {
    return;
  }

  await users.create({
    name: 'Admin',
    email,
    passwordHash: await hasher.hash(credentials.password),
    role: 'ADMIN',
  });
}