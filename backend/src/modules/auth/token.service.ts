import jwt from 'jsonwebtoken';
import type { Role } from '@prisma/client';

export interface TokenPayload{
  sub: string;
  role: Role;
}

export interface TokenService{
  sign(payload: TokenPayload): string;
  verify(token: string): TokenPayload;
}

export interface JwtTokenServiceOptions {
  secret: string;
  expiresIn: jwt.SignOptions['expiresIn'];
}

export class JwtTokenService implements TokenService {
  constructor(private readonly options: JwtTokenServiceOptions) {}

  sign(payload: TokenPayload): string {
    return jwt.sign({ role: payload.role }, this.options.secret, {
      subject: payload.sub,
      expiresIn: this.options.expiresIn,
    });
  }

  verify(token: string): TokenPayload {
    const decoded = jwt.verify(token, this.options.secret);
    if (
      typeof decoded === 'string' ||
      typeof decoded.sub !== 'string' ||
      (decoded.role !== 'USER' && decoded.role !== 'ADMIN')
    ) {
      throw new Error('Invalid token payload');
    }

    return { sub: decoded.sub, role: decoded.role };
  }
}