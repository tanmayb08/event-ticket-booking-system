import type { PasswordHasher } from './password-hasher';
import type { TokenService } from './token.service';
import type { NewUser, UserRecord, UserRepository } from '../users/user.repository';
import { ConflictError, UnauthorizedError } from '../../shared/errors';

type AuthDependencies = {
  users: UserRepository;
  hasher: PasswordHasher;
  tokens: TokenService;
};

type AuthUser = Pick<UserRecord, 'id' | 'name' | 'email' | 'role'>;

type AuthResult = {
  user: AuthUser;
  token: string;
};

export class AuthService {
  constructor(private readonly dependencies: AuthDependencies) {}

  async register(input: {
    name: string;
    email: string;
    password: string;
  }): Promise<AuthResult> {
    const email = input.email.trim().toLowerCase();
    if (await this.dependencies.users.findByEmail(email)) {
      throw new ConflictError('Email already registered');
    }

    const newUser: NewUser = {
      name: input.name,
      email,
      passwordHash: await this.dependencies.hasher.hash(input.password),
      role: 'USER',
    };
    const user = await this.dependencies.users.create(newUser);
    return this.createAuthResult(user);
  }

  async login(input: { email: string; password: string }): Promise<AuthResult> {
    const email = input.email.trim().toLowerCase();
    const user = await this.dependencies.users.findByEmail(email);
    if (
      !user ||
      !(await this.dependencies.hasher.compare(input.password, user.passwordHash))
    ) {
      throw new UnauthorizedError('Invalid email or password');
    }

    return this.createAuthResult(user);
  }

  private createAuthResult(user: UserRecord): AuthResult {
    const safeUser: AuthUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
    return {
      user: safeUser,
      token: this.dependencies.tokens.sign({ sub: user.id, role: user.role }),
    };
  }
}
