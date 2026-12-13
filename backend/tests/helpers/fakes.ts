import { Role } from '@prisma/client';
import { UserRepository, UserRecord, NewUser } from '../../src/modules/users/user.repository';
import { PasswordHasher } from '../../src/modules/auth/password-hasher';
import { TokenService, TokenPayload } from '../../src/modules/auth/token.service';

/** In-memory stand-in so service logic can be unit-tested without a database. */
export class InMemoryUserRepository implements UserRepository {
  private users: UserRecord[] = [];

  async findByEmail(email: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.email === email) ?? null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.id === id) ?? null;
  }

  async create(data: NewUser): Promise<UserRecord> {
    const user: UserRecord = {
      id: `user-${this.users.length + 1}`,
      createdAt: new Date('2030-01-01T00:00:00Z'),
      ...data,
      role: data.role ?? Role.USER,
    };
    this.users.push(user);
    return user;
  }

  all(): UserRecord[] {
    return [...this.users];
  }
}

/** Deterministic, obviously-not-plaintext hasher. */
export class FakePasswordHasher implements PasswordHasher {
  async hash(plain: string): Promise<string> {
    return `hashed::${plain}`;
  }
  async compare(plain: string, hash: string): Promise<boolean> {
    return hash === `hashed::${plain}`;
  }
}

/** Records the payload it was asked to sign so tests can inspect it. */
export class FakeTokenService implements TokenService {
  lastPayload: TokenPayload | null = null;

  sign(payload: TokenPayload): string {
    this.lastPayload = payload;
    return `token-for-${payload.sub}`;
  }

  verify(token: string): TokenPayload {
    if (!token.startsWith('token-for-')) throw new Error('invalid token');
    return { sub: token.replace('token-for-', ''), role: 'USER' };
  }
}
