import jwt from 'jsonwebtoken';
import type { Role, User } from '@prisma/client';
import { env } from '../../src/config/env';

type TokenUser = Pick<User, 'id' | 'role'> | { id: string; role: Role };

export function authHeader(user: TokenUser): string {
  const token = jwt.sign(
    { role: user.role },
    env.JWT_SECRET,
    {
      subject: user.id,
      expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    },
  );
  return `Bearer ${token}`;
}
