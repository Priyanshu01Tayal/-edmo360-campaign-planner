import { Request, Response, NextFunction } from 'express';
import { CampaignService } from '../services/campaignService';
import { Repositories } from '../repositories/types';
import { CAMPAIGN_STATES, CampaignState } from '../types/domain';
import { AppError } from '../utils/errors';
import { getParam, sendSuccess } from '../utils/http';
import { computePlanMetrics } from '../services/recommendationService';
import { processAssistantMessage, AssistantDraft } from '../services/assistantService';

export function createCampaignController(campaignService: CampaignService, repos: Repositories) {
  return {
    async list(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const rawState = typeof req.query.state === 'string' ? req.query.state : undefined;
        const state =
          rawState && CAMPAIGN_STATES.includes(rawState as CampaignState)
            ? (rawState as CampaignState)
            : undefined;
        const program = typeof req.query.program === 'string' && req.query.program ? req.query.program : undefined;
        const search = typeof req.query.search === 'string' && req.query.search ? req.query.search : undefined;

        const campaigns = await repos.campaigns.findAll({ state, program, search });
        const enriched = await Promise.all(
          campaigns.map(async (c) => {
            const assets = await repos.assets.findByCampaignId(c.id);
            const metrics = computePlanMetrics(
              c.approvedPlan?.channels ?? c.selectedChannels,
              c.brief
            );
            return {
              ...c,
              metrics,
              assetSummary: {
                total: assets.length,
                approved: assets.filter((a) => a.status === 'APPROVED').length,
                draft: assets.filter((a) => a.status === 'DRAFT').length,
                needsChanges: assets.filter((a) => a.status === 'NEEDS_CHANGES').length
              }
            };
          })
        );
        sendSuccess(res, { campaigns: enriched });
      } catch (err) {
        next(err);
      }
    },

    async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const campaign = await repos.campaigns.findById(getParam(req, 'id'));
        if (!campaign) {
          throw new AppError(404, 'CAMPAIGN_NOT_FOUND', 'Campaign not found.');
        }
        const assets = await repos.assets.findByCampaignId(campaign.id);
        const metrics = computePlanMetrics(
          campaign.approvedPlan?.channels ?? campaign.selectedChannels,
          campaign.brief
        );
        sendSuccess(res, { campaign, assets, metrics });
      } catch (err) {
        next(err);
      }
    },

    async create(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const campaign = await campaignService.createCampaign(req.body, req.user!);
        sendSuccess(res, { campaign }, 201, 'Event brief saved.');
      } catch (err) {
        next(err);
      }
    },

    async updateBrief(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const campaign = await campaignService.updateBrief(getParam(req, 'id'), req.body, req.user!);
        sendSuccess(res, { campaign }, 200, 'Event brief updated.');
      } catch (err) {
        next(err);
      }
    },

    async generateRecommendations(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const campaign = await campaignService.generateCampaignRecommendations(getParam(req, 'id'), req.user!);
        const metrics = computePlanMetrics(campaign.selectedChannels, campaign.brief);
        sendSuccess(res, { campaign, metrics }, 200, 'Campaign recommendations generated.');
      } catch (err) {
        next(err);
      }
    },

    async updatePlan(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { selectedChannels, expectedVersion } = req.body;
        const campaign = await campaignService.updatePlan(
          getParam(req, 'id'),
          selectedChannels,
          req.user!,
          expectedVersion
        );
        const metrics = computePlanMetrics(campaign.selectedChannels, campaign.brief);
        sendSuccess(res, { campaign, metrics }, 200, 'Campaign plan updated.');
      } catch (err) {
        next(err);
      }
    },

    async approvePlan(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { selectedChannels, expectedVersion } = req.body || {};
        const campaign = await campaignService.approvePlan(
          getParam(req, 'id'),
          req.user!,
          selectedChannels,
          expectedVersion
        );
        sendSuccess(res, { campaign }, 200, 'Campaign plan approved.');
      } catch (err) {
        next(err);
      }
    },

    async generateAssets(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await campaignService.generateAssets(getParam(req, 'id'), req.user!);
        sendSuccess(res, result, 200, 'Marketing assets generated.');
      } catch (err) {
        next(err);
      }
    },

    async getAssets(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const campaign = await repos.campaigns.findById(getParam(req, 'id'));
        if (!campaign) {
          throw new AppError(404, 'CAMPAIGN_NOT_FOUND', 'Campaign not found.');
        }
        const assets = await repos.assets.findByCampaignId(campaign.id);
        sendSuccess(res, { assets });
      } catch (err) {
        next(err);
      }
    },

    async launch(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { expectedVersion } = req.body || {};
        const campaign = await campaignService.launchCampaign(getParam(req, 'id'), req.user!, expectedVersion);
        sendSuccess(res, { campaign }, 200, 'Campaign launched (simulated).');
      } catch (err) {
        next(err);
      }
    },

    async getCampaignAudit(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const campaign = await repos.campaigns.findById(getParam(req, 'id'));
        if (!campaign) {
          throw new AppError(404, 'CAMPAIGN_NOT_FOUND', 'Campaign not found.');
        }
        const logs = await repos.audit.findByCampaignId(campaign.id);
        sendSuccess(res, { logs });
      } catch (err) {
        next(err);
      }
    },

    async assistant(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { message, draftBrief, createCampaign } = req.body as {
          message: string;
          draftBrief?: AssistantDraft;
          createCampaign?: boolean;
        };
        const result = processAssistantMessage(message, draftBrief);

        if (createCampaign && result.readyToCreate && result.completeBrief) {
          const created = await campaignService.createCampaign(result.completeBrief, req.user!);
          const withRecs = await campaignService.generateCampaignRecommendations(created.id, req.user!);
          sendSuccess(res, {
            ...result,
            campaign: withRecs
          }, 201, 'Draft campaign and recommendations created. Review and confirm approval inside the workspace.');
          return;
        }

        sendSuccess(res, result);
      } catch (err) {
        next(err);
      }
    }
  };
}
