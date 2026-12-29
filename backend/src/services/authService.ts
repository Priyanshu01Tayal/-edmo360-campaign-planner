import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { Repositories } from '../repositories/types';
import { AuthUser, PublicUser } from '../types/domain';
import { AppError } from '../utils/errors';

export class AuthService {
  constructor(private readonly repos: Repositories) {}

  async login(email: string, password: string): Promise<{ token: string; user: PublicUser }> {
    const user = await this.repos.users.findByEmail(email.toLowerCase().trim());
    if (!user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      name: user.name
    };

    const options: SignOptions = {
      expiresIn: env.jwtExpiresIn as SignOptions['expiresIn']
    };

    const token = jwt.sign(payload, env.jwtSecret, options);
    const { passwordHash: _, ...publicUser } = user;
    return { token, user: publicUser };
  }

  async getCurrentUser(userId: string): Promise<AuthUser> {
    const user = await this.repos.users.findById(userId);
    if (!user) {
      throw new AppError(401, 'USER_NOT_FOUND', 'Account no longer exists.');
    }
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      title: user.title
    };
  }
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}
