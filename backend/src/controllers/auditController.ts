import { Request, Response, NextFunction } from 'express';
import { Repositories } from '../repositories/types';
import { AUDIT_ACTIONS, AuditAction } from '../types/domain';
import { sendSuccess } from '../utils/http';
import { CHANNEL_SPECS } from '../services/channelConfig';
import { PROHIBITED_CLAIM_PATTERNS } from '../services/validationService';
import { env } from '../config/env';

export function createAuditController(repos: Repositories) {
  return {
    async list(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const campaignId =
          typeof req.query.campaignId === 'string' && req.query.campaignId ? req.query.campaignId : undefined;
        const rawAction = typeof req.query.action === 'string' ? req.query.action : undefined;
        const action =
          rawAction && AUDIT_ACTIONS.includes(rawAction as AuditAction)
            ? (rawAction as AuditAction)
            : undefined;
        const search = typeof req.query.search === 'string' && req.query.search ? req.query.search : undefined;
        const limit = req.query.limit ? Number(req.query.limit) : 200;

        const logs = await repos.audit.findAll({ campaignId, action, search, limit });
        sendSuccess(res, { logs });
      } catch (err) {
        next(err);
      }
    },

    async config(_req: Request, res: Response): Promise<void> {
      sendSuccess(res, {
        institution: 'Connected University',
        textGenerator: env.textGenerator,
        llmConfigured: Boolean(env.llm.apiKey),
        channels: Object.values(CHANNEL_SPECS),
        prohibitedPatterns: PROHIBITED_CLAIM_PATTERNS.map((p) => ({
          code: p.code,
          label: p.label
        })),
        complianceNote:
          'Rule-based checks enforce demo character limits, prohibited admissions/outcome phrases, and unchecked email consent. They do not constitute complete legal or regulatory compliance.'
      });
    }
  };
}
