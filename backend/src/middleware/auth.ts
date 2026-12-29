import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { Repositories } from '../repositories/types';
import { AuthUser, UserRole } from '../types/domain';
import { sendError } from '../utils/http';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

interface JwtPayloadShape {
  sub: string;
  email: string;
  role: UserRole;
  name: string;
}

export function createAuthenticateMiddleware(repos: Repositories) {
  return async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      sendError(res, 401, 'AUTHENTICATION_REQUIRED', 'Authentication token is required.');
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      sendError(res, 401, 'AUTHENTICATION_REQUIRED', 'Authentication token is empty.');
      return;
    }

    try {
      const decoded = jwt.verify(token, env.jwtSecret) as JwtPayloadShape;
      const user = await repos.users.findById(decoded.sub);
      if (!user) {
        sendError(res, 401, 'INVALID_TOKEN', 'User account for this token was not found.');
        return;
      }

      req.user = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        title: user.title
      };
      next();
    } catch {
      sendError(res, 401, 'INVALID_TOKEN', 'Invalid or expired authentication token.');
    }
  };
}

export function requireRole(...allowedRoles: UserRole[]) {
  return function roleGuard(req: Request, res: Response, next: NextFunction): void {
    if (!req.user) {
      sendError(res, 401, 'AUTHENTICATION_REQUIRED', 'Authentication is required.');
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      sendError(
        res,
        403,
        'FORBIDDEN',
        `Access denied. Your role (${req.user.role}) does not have permission to access the EDMO 360 campaign planner.`
      );
      return;
    }

    next();
  };
}
