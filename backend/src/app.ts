import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { isDatabaseConnected } from './config/db';
import { Repositories } from './repositories/types';
import { TextGenerator } from './generators/types';
import { createTextGenerator } from './generators/factory';
import { AuthService } from './services/authService';
import { CampaignService } from './services/campaignService';
import { createAuthenticateMiddleware, requireRole } from './middleware/auth';
import { validateBody } from './middleware/validate';
import { errorHandler } from './middleware/errorHandler';
import { createAuthController } from './controllers/authController';
import { createCampaignController } from './controllers/campaignController';
import { createAssetController } from './controllers/auditAndMetaHelpers';
import { createAuditController } from './controllers/auditController';
import {
  approveAssetSchema,
  approvePlanSchema,
  assistantMessageSchema,
  eventBriefSchema,
  launchCampaignSchema,
  loginSchema,
  rejectAssetSchema,
  updateAssetSchema,
  updatePlanSchema
} from './validators/schemas';
import { sendError, sendSuccess } from './utils/http';

export interface AppDependencies {
  repos: Repositories;
  textGenerator?: TextGenerator;
  dbConnectedCheck?: () => boolean;
}

export function createApp(deps: AppDependencies): Express {
  const app = express();
  const textGenerator = deps.textGenerator ?? createTextGenerator();
  const authService = new AuthService(deps.repos);
  const campaignService = new CampaignService(deps.repos, textGenerator);

  const authController = createAuthController(authService);
  const campaignController = createCampaignController(campaignService, deps.repos);
  const assetController = createAssetController(campaignService);
  const auditController = createAuditController(deps.repos);

  const authenticate = createAuthenticateMiddleware(deps.repos);
  const requireMarketing = requireRole('MARKETING');

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.corsOrigins.includes(origin) || env.corsOrigins.includes('*')) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true
    })
  );
  app.use(express.json({ limit: '1mb' }));

  // Public health check
  app.get('/api/health', (_req, res) => {
    const dbCheck = deps.dbConnectedCheck ?? isDatabaseConnected;
    sendSuccess(res, {
      status: 'ok',
      service: 'edmo360-backend',
      institution: 'Connected University',
      database: dbCheck() ? 'connected' : 'disconnected',
      textGenerator: textGenerator.providerName,
      timestamp: new Date().toISOString()
    });
  });

  // Auth routes
  app.post('/api/auth/login', validateBody(loginSchema), authController.login);
  app.get('/api/auth/me', authenticate, authController.me);

  // Configuration metadata for authenticated Marketing users
  app.get('/api/meta/config', authenticate, requireMarketing, auditController.config);

  // Optional stretch assistant endpoint (still enforces Marketing RBAC + existing services)
  app.post(
    '/api/assistant',
    authenticate,
    requireMarketing,
    validateBody(assistantMessageSchema),
    campaignController.assistant
  );

  // Protected Campaign API (Marketing role strictly required)
  const campaignRouter = express.Router();
  campaignRouter.use(authenticate, requireMarketing);

  campaignRouter.get('/', campaignController.list);
  campaignRouter.post('/', validateBody(eventBriefSchema), campaignController.create);
  campaignRouter.get('/:id', campaignController.getById);
  campaignRouter.patch('/:id/brief', validateBody(eventBriefSchema), campaignController.updateBrief);
  campaignRouter.post('/:id/recommendations', campaignController.generateRecommendations);
  campaignRouter.patch('/:id/plan', validateBody(updatePlanSchema), campaignController.updatePlan);
  campaignRouter.post('/:id/approve-plan', validateBody(approvePlanSchema), campaignController.approvePlan);
  campaignRouter.post('/:id/generate-assets', campaignController.generateAssets);
  campaignRouter.get('/:id/assets', campaignController.getAssets);
  campaignRouter.post('/:id/launch', validateBody(launchCampaignSchema), campaignController.launch);
  campaignRouter.get('/:id/audit', campaignController.getCampaignAudit);

  app.use('/api/campaigns', campaignRouter);

  // Protected Asset API (Marketing role strictly required)
  const assetRouter = express.Router();
  assetRouter.use(authenticate, requireMarketing);

  assetRouter.patch('/:id', validateBody(updateAssetSchema), assetController.update);
  assetRouter.post('/:id/regenerate', assetController.regenerate);
  assetRouter.post('/:id/approve', validateBody(approveAssetSchema), assetController.approve);
  assetRouter.post('/:id/reject', validateBody(rejectAssetSchema), assetController.reject);

  app.use('/api/assets', assetRouter);

  // Protected Audit API (read-only — no update/delete endpoints exposed)
  const auditRouter = express.Router();
  auditRouter.use(authenticate, requireMarketing);
  auditRouter.get('/', auditController.list);

  app.use('/api/audit', auditRouter);

  // Unknown routes
  app.use((_req, res) => {
    sendError(res, 404, 'NOT_FOUND', 'The requested API endpoint does not exist.');
  });

  // Centralized error handler
  app.use(errorHandler);

  return app;
}
