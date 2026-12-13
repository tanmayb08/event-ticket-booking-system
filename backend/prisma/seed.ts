import bcrypt from 'bcrypt';
import { env } from '../src/config/env';
import { prisma } from '../src/config/prisma';

async function seedAdmin(): Promise<void> {
  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);

  await prisma.user.upsert({
    where: { email: env.ADMIN_EMAIL },
    update: { name: 'Admin', passwordHash, role: 'ADMIN' },
    create: {
      name: 'Admin',
      email: env.ADMIN_EMAIL,
      passwordHash,
      role: 'ADMIN',
    },
  });
}

seedAdmin()
  .catch((error: unknown) => {
    console.error('Failed to seed admin user:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
