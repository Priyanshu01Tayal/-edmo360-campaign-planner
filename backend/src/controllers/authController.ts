import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/authService';
import { sendSuccess } from '../utils/http';

export function createAuthController(authService: AuthService) {
  return {
    async login(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { email, password } = req.body as { email: string; password: string };
        const result = await authService.login(email, password);
        sendSuccess(res, result, 200, 'Signed in successfully.');
      } catch (err) {
        next(err);
      }
    },

    async me(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const user = await authService.getCurrentUser(req.user!.id);
        sendSuccess(res, { user });
      } catch (err) {
        next(err);
      }
    }
  };
}
