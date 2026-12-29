import { Request, Response, NextFunction } from 'express';
import { CampaignService } from '../services/campaignService';
import { getParam, sendSuccess } from '../utils/http';

export function createAssetController(campaignService: CampaignService) {
  return {
    async update(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { content, title, expectedRevision } = req.body;
        const result = await campaignService.updateAsset(
          getParam(req, 'id'),
          content,
          req.user!,
          title,
          expectedRevision
        );
        sendSuccess(res, result, 200, 'Asset saved as Draft.');
      } catch (err) {
        next(err);
      }
    },

    async regenerate(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await campaignService.regenerateAsset(getParam(req, 'id'), req.user!);
        sendSuccess(res, result, 200, 'Asset regenerated as Draft.');
      } catch (err) {
        next(err);
      }
    },

    async approve(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { expectedRevision } = req.body || {};
        const result = await campaignService.approveAsset(getParam(req, 'id'), req.user!, expectedRevision);
        sendSuccess(res, result, 200, 'Asset approved.');
      } catch (err) {
        next(err);
      }
    },

    async reject(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { reason, expectedRevision } = req.body;
        const result = await campaignService.rejectAsset(getParam(req, 'id'), reason, req.user!, expectedRevision);
        sendSuccess(res, result, 200, 'Changes requested for asset.');
      } catch (err) {
        next(err);
      }
    }
  };
}
