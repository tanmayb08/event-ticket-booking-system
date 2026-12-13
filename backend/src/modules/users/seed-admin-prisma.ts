import type { PrismaClient } from '@prisma/client';
import { BcryptPasswordHasher } from '../auth/password-hasher';

type AdminCredentials = {
  email: string;
  password: string;
};

export async function seedAdminWithPrisma(
  client: Pick<PrismaClient, 'user'>,
  credentials: AdminCredentials,
): Promise<void> {
  const email = credentials.email.trim().toLowerCase();
  const passwordHash = await new BcryptPasswordHasher().hash(credentials.password);

  await client.user.upsert({
    where: { email },
    update: { name: 'Admin', passwordHash, role: 'ADMIN' },
    create: { name: 'Admin', email, passwordHash, role: 'ADMIN' },
  });
}
