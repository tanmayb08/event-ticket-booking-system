import { AuthService } from '../../../src/modules/auth/auth.service';
import { ConflictError, UnauthorizedError } from '../../../src/shared/errors';
import {
  FakePasswordHasher,
  FakeTokenService,
  InMemoryUserRepository,
} from '../../helpers/fakes';

/**
 * Unit tests for AuthService business rules.
 * Numbers in brackets (#n) refer to the Phase 2 test list in PLAN.md.
 */
describe('AuthService', () => {
  let users: InMemoryUserRepository;
  let tokens: FakeTokenService;
  let service: AuthService;

  const validInput = { name: 'Asha Rao', email: 'asha@example.com', password: 'Password123!' };

  beforeEach(() => {
    users = new InMemoryUserRepository();
    tokens = new FakeTokenService();
    service = new AuthService({ users, hasher: new FakePasswordHasher(), tokens });
  });

  describe('register', () => {
    it('creates a user and returns a token (#1)', async () => {
      const result = await service.register(validInput);

      expect(result.token).toEqual(expect.any(String));
      expect(result.user).toMatchObject({ name: 'Asha Rao', email: 'asha@example.com', role: 'USER' });
      expect(users.all()).toHaveLength(1);
    });

    it('never returns the password hash (#1)', async () => {
      const result = await service.register(validInput);

      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result.user).not.toHaveProperty('password');
    });

    it('stores a hashed password, not the plaintext (#2)', async () => {
      await service.register(validInput);

      const [stored] = users.all();
      expect(stored.passwordHash).not.toBe(validInput.password);
      expect(stored.passwordHash).toBe('hashed::Password123!');
    });

    it('always assigns role USER, even if ADMIN is smuggled in (#3)', async () => {
      const sneaky = { ...validInput, role: 'ADMIN' } as typeof validInput;

      const result = await service.register(sneaky);

      expect(result.user.role).toBe('USER');
      expect(users.all()[0].role).toBe('USER');
    });

    it('normalises the email to trimmed lowercase (#7)', async () => {
      await service.register({ ...validInput, email: '  Asha@Example.COM ' });

      expect(users.all()[0].email).toBe('asha@example.com');
    });

    it('rejects a duplicate email with ConflictError (#7)', async () => {
      await service.register(validInput);

      await expect(service.register(validInput)).rejects.toBeInstanceOf(ConflictError);
      expect(users.all()).toHaveLength(1);
    });

    it('treats emails case-insensitively when detecting duplicates (#7)', async () => {
      await service.register(validInput);

      await expect(
        service.register({ ...validInput, email: 'ASHA@EXAMPLE.COM' }),
      ).rejects.toBeInstanceOf(ConflictError);
    });
  });

  describe('login', () => {
    beforeEach(async () => {
      await service.register(validInput);
    });

    it('returns the user and a token for correct credentials (#8)', async () => {
      const result = await service.login({ email: 'asha@example.com', password: 'Password123!' });

      expect(result.token).toEqual(expect.any(String));
      expect(result.user.email).toBe('asha@example.com');
    });

    it('never returns the password hash (#8)', async () => {
      const result = await service.login({ email: 'asha@example.com', password: 'Password123!' });

      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('accepts the email in any letter case (#8)', async () => {
      const result = await service.login({ email: 'ASHA@example.com', password: 'Password123!' });

      expect(result.user.email).toBe('asha@example.com');
    });

    it('rejects a wrong password with UnauthorizedError (#9)', async () => {
      await expect(
        service.login({ email: 'asha@example.com', password: 'WrongPassword1!' }),
      ).rejects.toBeInstanceOf(UnauthorizedError);
    });

    it('rejects an unknown email with UnauthorizedError (#10)', async () => {
      await expect(
        service.login({ email: 'nobody@example.com', password: 'Password123!' }),
      ).rejects.toBeInstanceOf(UnauthorizedError);
    });

    it('uses the same message for unknown email and wrong password (#10)', async () => {
      const wrongPassword = await service
        .login({ email: 'asha@example.com', password: 'WrongPassword1!' })
        .catch((e: Error) => e);
      const unknownEmail = await service
        .login({ email: 'nobody@example.com', password: 'Password123!' })
        .catch((e: Error) => e);

      expect((wrongPassword as Error).message).toBe((unknownEmail as Error).message);
    });

    it('signs a token carrying the user id and role (#11)', async () => {
      const result = await service.login({ email: 'asha@example.com', password: 'Password123!' });

      expect(tokens.lastPayload).toEqual({ sub: result.user.id, role: 'USER' });
    });
  });
});
