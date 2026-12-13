import { seedAdmin } from '../../../src/modules/users/seed-admin';
import { FakePasswordHasher, InMemoryUserRepository } from '../../helpers/fakes';

/** Admins are never created through /register, only through the seed script. */
describe('seedAdmin', () => {
  const credentials = { email: 'Admin@Example.com', password: 'AdminPass123!' };
  let users: InMemoryUserRepository;
  const hasher = new FakePasswordHasher();

  beforeEach(() => {
    users = new InMemoryUserRepository();
  });

  it('creates an ADMIN user with a hashed password', async () => {
    await seedAdmin({ users, hasher }, credentials);

    const [admin] = users.all();
    expect(admin.role).toBe('ADMIN');
    expect(admin.email).toBe('admin@example.com');
    expect(admin.passwordHash).toBe('hashed::AdminPass123!');
  });

  it('is idempotent: running twice creates only one admin', async () => {
    await seedAdmin({ users, hasher }, credentials);
    await seedAdmin({ users, hasher }, credentials);

    expect(users.all()).toHaveLength(1);
  });
});
