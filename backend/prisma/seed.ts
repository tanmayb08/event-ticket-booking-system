import { env } from '../src/config/env';
import { prisma } from '../src/config/prisma';
import { seedAdminWithPrisma } from '../src/modules/users/seed-admin-prisma';

seedAdminWithPrisma(prisma, {
  email: env.ADMIN_EMAIL,
  password: env.ADMIN_PASSWORD,
})
  .catch((error: unknown) => {
    console.error('Failed to seed admin user:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
