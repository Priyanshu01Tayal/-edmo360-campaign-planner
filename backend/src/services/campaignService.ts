import crypto from 'crypto';
import {
  AssetContent,
  AssetEntity,
  AuditAction,
  AuthUser,
  CampaignEntity,
  ChannelName,
  EventBrief,
  LaunchInfo,
  SelectedChannelPlan
} from '../types/domain';
import { Repositories } from '../repositories/types';
import { TextGenerator } from '../generators/types';
import { AppError } from '../utils/errors';
import { CHANNEL_SPECS, estimateRegistrations } from './channelConfig';
import { computePlanMetrics, generateRecommendations } from './recommendationService';
import { validateAssetContent, validateAssetEntity } from './validationService';

export interface ChannelPlanInput {
  channel: ChannelName;
  budget: number;
  audience?: string;
  reason?: string;
}

export class CampaignService {
  constructor(
    private readonly repos: Repositories,
    private readonly textGenerator: TextGenerator
  ) {}

  private async logAudit(
    actor: AuthUser,
    action: AuditAction,
    campaignId: string | null,
    details: Record<string, unknown>,
    assetId: string | null = null
  ): Promise<void> {
    await this.repos.audit.create({
      campaignId,
      assetId,
      userId: actor.id,
      userEmail: actor.email,
      role: actor.role,
      action,
      details
    });
  }

  private assertNotLaunched(campaign: CampaignEntity, actionLabel: string): void {
    if (campaign.state === 'LAUNCHED') {
      throw new AppError(
        409,
        'CAMPAIGN_LOCKED',
        `Cannot ${actionLabel} because this campaign has already been launched and is read-only.`
      );
    }
  }

  private checkExpectedVersion(campaign: CampaignEntity, expectedVersion?: number): void {
    if (expectedVersion !== undefined && expectedVersion !== campaign.version) {
      throw new AppError(
        409,
        'VERSION_CONFLICT',
        'This campaign was modified by another request. Please refresh and try again.',
        { expectedVersion, currentVersion: campaign.version }
      );
    }
  }

  private async requireCampaign(id: string): Promise<CampaignEntity> {
    const campaign = await this.repos.campaigns.findById(id);
    if (!campaign) {
      throw new AppError(404, 'CAMPAIGN_NOT_FOUND', 'Campaign not found.');
    }
    return campaign;
  }

  private async updateCampaignStrict(
    campaign: CampaignEntity,
    updates: Partial<Omit<CampaignEntity, 'id' | 'createdAt' | 'updatedAt' | 'version'>>
  ): Promise<CampaignEntity> {
    const updated = await this.repos.campaigns.updateWithVersion(campaign.id, campaign.version, updates);
    if (!updated) {
      throw new AppError(
        409,
        'VERSION_CONFLICT',
        'Concurrent update conflict detected while saving campaign. Please retry.'
      );
    }
    return updated;
  }

  async createCampaign(brief: EventBrief, actor: AuthUser): Promise<CampaignEntity> {
    const campaign = await this.repos.campaigns.create({
      brief,
      recommendations: [],
      selectedChannels: [],
      approvedPlan: null,
      state: 'BRIEF_CREATED',
      createdBy: actor.id,
      createdByEmail: actor.email,
      launchInfo: null
    });

    await this.logAudit(actor, 'BRIEF_CREATED', campaign.id, {
      campaignTitle: brief.title,
      summary: `Created event brief for ${brief.program} (${brief.eventType}) with $${brief.paidBudget.toLocaleString()} budget.`,
      brief
    });

    return campaign;
  }

  async updateBrief(campaignId: string, brief: EventBrief, actor: AuthUser): Promise<CampaignEntity> {
    const campaign = await this.requireCampaign(campaignId);
    this.assertNotLaunched(campaign, 'edit the event brief');

    const hadDownstreamData =
      campaign.state !== 'BRIEF_CREATED' || campaign.recommendations.length > 0 || campaign.approvedPlan !== null;

    if (hadDownstreamData) {
      await this.repos.assets.deleteByCampaignId(campaign.id);
    }

    const updated = await this.updateCampaignStrict(campaign, {
      brief,
      recommendations: [],
      selectedChannels: [],
      approvedPlan: null,
      state: 'BRIEF_CREATED'
    });

    await this.logAudit(actor, 'BRIEF_UPDATED', updated.id, {
      campaignTitle: brief.title,
      summary: hadDownstreamData
        ? 'Updated event brief; cleared prior recommendations, plan approval, and dependent assets.'
        : 'Updated event brief.',
      previousState: campaign.state,
      newState: updated.state,
      invalidatedDownstream: hadDownstreamData
    });

    return updated;
  }

  async generateCampaignRecommendations(campaignId: string, actor: AuthUser): Promise<CampaignEntity> {
    const campaign = await this.requireCampaign(campaignId);
    this.assertNotLaunched(campaign, 'regenerate recommendations');

    const recommendations = generateRecommendations(campaign.brief);
    const defaultSelected: SelectedChannelPlan[] = recommendations.map((rec) => ({
      channel: rec.channel,
      audience: rec.audience,
      reason: rec.reason,
      budget: rec.suggestedBudget,
      costPerRegistration: rec.costPerRegistration,
      estimatedRegistrations: rec.estimatedRegistrations
    }));

    const hadApprovedPlanOrAssets =
      campaign.approvedPlan !== null ||
      campaign.state === 'PLAN_APPROVED' ||
      campaign.state === 'ASSETS_GENERATED' ||
      campaign.state === 'READY_TO_LAUNCH';

    if (hadApprovedPlanOrAssets) {
      await this.repos.assets.deleteByCampaignId(campaign.id);
    }

    const updated = await this.updateCampaignStrict(campaign, {
      recommendations,
      selectedChannels: defaultSelected,
      approvedPlan: null,
      state: 'RECOMMENDATIONS_READY'
    });

    const metrics = computePlanMetrics(defaultSelected, campaign.brief);

    await this.logAudit(actor, 'RECOMMENDATIONS_GENERATED', updated.id, {
      campaignTitle: campaign.brief.title,
      summary: `Generated ${recommendations.length} channel recommendations totaling $${metrics.totalBudget.toLocaleString()} (${metrics.estimatedRegistrations} est. registrations).`,
      channels: recommendations.map((r) => r.channel),
      metrics
    });

    return updated;
  }

  private buildValidatedPlanChannels(
    campaign: CampaignEntity,
    inputChannels: ChannelPlanInput[]
  ): SelectedChannelPlan[] {
    const seen = new Set<ChannelName>();
    const recMap = new Map(campaign.recommendations.map((r) => [r.channel, r]));

    return inputChannels.map((item) => {
      if (seen.has(item.channel)) {
        throw new AppError(400, 'DUPLICATE_CHANNEL', `Channel "${item.channel}" was included more than once.`);
      }
      seen.add(item.channel);

      const spec = CHANNEL_SPECS[item.channel];
      if (!spec) {
        throw new AppError(400, 'INVALID_CHANNEL', `Unsupported channel "${item.channel}".`);
      }

      if (!Number.isFinite(item.budget) || item.budget < 0) {
        throw new AppError(
          400,
          'INVALID_BUDGET',
          `Budget for ${item.channel} must be a non-negative valid number.`
        );
      }

      const rec = recMap.get(item.channel);
      const budget = Math.round(item.budget * 100) / 100;
      return {
        channel: item.channel,
        audience: item.audience?.trim() || rec?.audience || spec.defaultAudienceHint,
        reason: item.reason?.trim() || rec?.reason || `Selected ${item.channel} for campaign reach.`,
        budget,
        costPerRegistration: spec.costPerRegistration,
        estimatedRegistrations: estimateRegistrations(budget, spec.costPerRegistration)
      };
    });
  }

  async updatePlan(
    campaignId: string,
    inputChannels: ChannelPlanInput[],
    actor: AuthUser,
    expectedVersion?: number
  ): Promise<CampaignEntity> {
    const campaign = await this.requireCampaign(campaignId);
    this.assertNotLaunched(campaign, 'edit the campaign plan');
    this.checkExpectedVersion(campaign, expectedVersion);

    if (campaign.state === 'BRIEF_CREATED') {
      throw new AppError(
        409,
        'RECOMMENDATIONS_REQUIRED',
        'Generate channel recommendations before editing the campaign plan.'
      );
    }

    const selectedChannels = this.buildValidatedPlanChannels(campaign, inputChannels);
    const metrics = computePlanMetrics(selectedChannels, campaign.brief);

    const wasApprovedOrBeyond =
      campaign.state === 'PLAN_APPROVED' ||
      campaign.state === 'ASSETS_GENERATED' ||
      campaign.state === 'READY_TO_LAUNCH';

    let invalidatedAssetsCount = 0;
    if (wasApprovedOrBeyond) {
      const existingAssets = await this.repos.assets.findByCampaignId(campaign.id);
      invalidatedAssetsCount = existingAssets.length;
      if (invalidatedAssetsCount > 0) {
        await this.repos.assets.deleteByCampaignId(campaign.id);
      }
    }

    const updated = await this.updateCampaignStrict(campaign, {
      selectedChannels,
      approvedPlan: wasApprovedOrBeyond ? null : campaign.approvedPlan,
      state: wasApprovedOrBeyond ? 'RECOMMENDATIONS_READY' : campaign.state
    });

    await this.logAudit(actor, wasApprovedOrBeyond ? 'PLAN_INVALIDATED' : 'PLAN_UPDATED', updated.id, {
      campaignTitle: campaign.brief.title,
      summary: wasApprovedOrBeyond
        ? `Edited an approved plan: reset to RECOMMENDATIONS_READY and invalidated ${invalidatedAssetsCount} dependent asset(s). Fresh approval required.`
        : `Updated selected channel budgets ($${metrics.totalBudget.toLocaleString()} total, ${metrics.estimatedRegistrations} est. registrations).`,
      selectedChannels: selectedChannels.map((c) => ({ channel: c.channel, budget: c.budget })),
      metrics,
      invalidatedAssetsCount
    });

    return updated;
  }

  async approvePlan(
    campaignId: string,
    actor: AuthUser,
    inputChannels?: ChannelPlanInput[],
    expectedVersion?: number
  ): Promise<CampaignEntity> {
    const campaign = await this.requireCampaign(campaignId);
    this.assertNotLaunched(campaign, 'approve the campaign plan');
    this.checkExpectedVersion(campaign, expectedVersion);

    if (campaign.state === 'BRIEF_CREATED') {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        'Campaign recommendations must be generated before approving a plan.'
      );
    }

    if (
      campaign.state === 'ASSETS_GENERATED' ||
      campaign.state === 'READY_TO_LAUNCH'
    ) {
      throw new AppError(
        409,
        'PLAN_ALREADY_APPROVED',
        'Plan is already approved with generated assets. Edit the plan first if you want to revise and re-approve it.'
      );
    }

    const rawChannels = inputChannels
      ? this.buildValidatedPlanChannels(campaign, inputChannels)
      : campaign.selectedChannels;

    if (rawChannels.length === 0) {
      throw new AppError(
        400,
        'NO_CHANNELS_SELECTED',
        'Select at least one campaign channel before approving the plan.'
      );
    }

    // Revalidate every budget strictly on the server
    for (const ch of rawChannels) {
      if (!Number.isFinite(ch.budget) || ch.budget <= 0) {
        throw new AppError(
          400,
          'INVALID_BUDGET',
          `Budget for ${ch.channel} must be greater than $0.`
        );
      }
    }

    const metrics = computePlanMetrics(rawChannels, campaign.brief);
    if (metrics.totalBudget > campaign.brief.paidBudget) {
      throw new AppError(
        400,
        'BUDGET_EXCEEDED',
        `Selected budget ($${metrics.totalBudget.toLocaleString()}) exceeds the brief's paid budget ($${campaign.brief.paidBudget.toLocaleString()}).`,
        metrics
      );
    }

    const planVersion = (campaign.approvedPlan?.planVersion ?? 0) + 1;
    const updated = await this.updateCampaignStrict(campaign, {
      selectedChannels: rawChannels,
      approvedPlan: {
        channels: rawChannels,
        ...metrics,
        approvedAt: new Date(),
        approvedBy: actor.id,
        approvedByEmail: actor.email,
        planVersion
      },
      state: 'PLAN_APPROVED'
    });

    await this.logAudit(actor, 'PLAN_APPROVED', updated.id, {
      campaignTitle: campaign.brief.title,
      summary: `Approved campaign plan (v${planVersion}) with ${rawChannels.length} channel(s), $${metrics.totalBudget.toLocaleString()} budget, and ${metrics.estimatedRegistrations} est. registrations.`,
      channels: rawChannels.map((c) => ({
        channel: c.channel,
        budget: c.budget,
        estimatedRegistrations: c.estimatedRegistrations
      })),
      metrics
    });

    return updated;
  }

  async generateAssets(
    campaignId: string,
    actor: AuthUser
  ): Promise<{ campaign: CampaignEntity; assets: AssetEntity[] }> {
    const campaign = await this.requireCampaign(campaignId);
    this.assertNotLaunched(campaign, 'generate assets');

    if (campaign.state !== 'PLAN_APPROVED' || !campaign.approvedPlan) {
      if (campaign.state === 'ASSETS_GENERATED' || campaign.state === 'READY_TO_LAUNCH') {
        const existing = await this.repos.assets.findByCampaignId(campaign.id);
        return { campaign, assets: existing };
      }
      throw new AppError(
        409,
        'PLAN_APPROVAL_REQUIRED',
        'Campaign plan must be approved before generating marketing assets.'
      );
    }

    // Clear any stale assets defensively before fresh generation
    await this.repos.assets.deleteByCampaignId(campaign.id);

    const approvedChannels = campaign.approvedPlan.channels;
    const assetsToCreate: Array<Omit<AssetEntity, 'id' | 'createdAt' | 'updatedAt'>> = [];

    for (const chPlan of approvedChannels) {
      const adCopy = await this.textGenerator.generateAdCopy({
        brief: campaign.brief,
        channel: chPlan.channel,
        audience: chPlan.audience,
        variant: 0
      });
      const validation = validateAssetContent(adCopy, chPlan.channel);
      assetsToCreate.push({
        campaignId: campaign.id,
        type: 'AD_COPY',
        channel: chPlan.channel,
        title: `${chPlan.channel} Ad Copy`,
        content: adCopy,
        status: 'DRAFT',
        revision: 1,
        approvedRevision: null,
        validationErrors: validation.errors,
        rejectionReason: null,
        approvedBy: null,
        approvedByEmail: null,
        approvedAt: null,
        generatedBy: this.textGenerator.providerName
      });
    }

    const landingPage = await this.textGenerator.generateLandingPage({
      brief: campaign.brief,
      selectedChannels: approvedChannels.map((c) => c.channel),
      variant: 0
    });
    const lpValidation = validateAssetContent(landingPage, null);
    assetsToCreate.push({
      campaignId: campaign.id,
      type: 'LANDING_PAGE',
      channel: null,
      title: 'Event Landing Page',
      content: landingPage,
      status: 'DRAFT',
      revision: 1,
      approvedRevision: null,
      validationErrors: lpValidation.errors,
      rejectionReason: null,
      approvedBy: null,
      approvedByEmail: null,
      approvedAt: null,
      generatedBy: this.textGenerator.providerName
    });

    const regForm = await this.textGenerator.generateRegistrationForm({
      brief: campaign.brief,
      variant: 0
    });
    const rfValidation = validateAssetContent(regForm, null);
    assetsToCreate.push({
      campaignId: campaign.id,
      type: 'REGISTRATION_FORM',
      channel: null,
      title: 'Event Registration Form',
      content: regForm,
      status: 'DRAFT',
      revision: 1,
      approvedRevision: null,
      validationErrors: rfValidation.errors,
      rejectionReason: null,
      approvedBy: null,
      approvedByEmail: null,
      approvedAt: null,
      generatedBy: this.textGenerator.providerName
    });

    const createdAssets = await this.repos.assets.createMany(assetsToCreate);
    const updatedCampaign = await this.updateCampaignStrict(campaign, {
      state: 'ASSETS_GENERATED'
    });

    await this.logAudit(actor, 'ASSETS_GENERATED', updatedCampaign.id, {
      campaignTitle: campaign.brief.title,
      summary: `Generated ${createdAssets.length} marketing assets using ${this.textGenerator.providerName} generator (${approvedChannels.length} channel ads, landing page, registration form).`,
      generator: this.textGenerator.providerName,
      assetIds: createdAssets.map((a) => a.id)
    });

    return { campaign: updatedCampaign, assets: createdAssets };
  }

  private async getCampaignAndAsset(assetId: string): Promise<{ campaign: CampaignEntity; asset: AssetEntity }> {
    const asset = await this.repos.assets.findById(assetId);
    if (!asset) {
      throw new AppError(404, 'ASSET_NOT_FOUND', 'Asset not found.');
    }
    const campaign = await this.requireCampaign(asset.campaignId);
    return { campaign, asset };
  }

  private areAllRequiredAssetsApproved(campaign: CampaignEntity, assets: AssetEntity[]): {
    ready: boolean;
    missing: string[];
    unapproved: string[];
    invalid: string[];
  } {
    const approvedChannels = campaign.approvedPlan?.channels.map((c) => c.channel) ?? [];
    const missing: string[] = [];
    const unapproved: string[] = [];
    const invalid: string[] = [];

    for (const ch of approvedChannels) {
      const ad = assets.find((a) => a.type === 'AD_COPY' && a.channel === ch);
      if (!ad) {
        missing.push(`${ch} Ad Copy`);
        continue;
      }
      if (ad.status !== 'APPROVED' || ad.approvedRevision !== ad.revision) {
        unapproved.push(ad.title);
      }
      if (!validateAssetEntity(ad).valid) {
        invalid.push(ad.title);
      }
    }

    const lp = assets.find((a) => a.type === 'LANDING_PAGE');
    if (!lp) missing.push('Event Landing Page');
    else {
      if (lp.status !== 'APPROVED' || lp.approvedRevision !== lp.revision) unapproved.push(lp.title);
      if (!validateAssetEntity(lp).valid) invalid.push(lp.title);
    }

    const rf = assets.find((a) => a.type === 'REGISTRATION_FORM');
    if (!rf) missing.push('Event Registration Form');
    else {
      if (rf.status !== 'APPROVED' || rf.approvedRevision !== rf.revision) unapproved.push(rf.title);
      if (!validateAssetEntity(rf).valid) invalid.push(rf.title);
    }

    return {
      ready: missing.length === 0 && unapproved.length === 0 && invalid.length === 0,
      missing,
      unapproved,
      invalid
    };
  }

  async updateAsset(
    assetId: string,
    content: AssetContent,
    actor: AuthUser,
    title?: string,
    expectedRevision?: number
  ): Promise<{ asset: AssetEntity; campaign: CampaignEntity }> {
    const { campaign, asset } = await this.getCampaignAndAsset(assetId);
    this.assertNotLaunched(campaign, 'edit an asset');

    if (expectedRevision !== undefined && expectedRevision !== asset.revision) {
      throw new AppError(
        409,
        'REVISION_CONFLICT',
        'This asset has been updated in another request. Please refresh and try again.'
      );
    }

    if (
      (asset.type === 'AD_COPY' && content.kind !== 'AD_COPY') ||
      (asset.type === 'LANDING_PAGE' && content.kind !== 'LANDING_PAGE') ||
      (asset.type === 'REGISTRATION_FORM' && content.kind !== 'REGISTRATION_FORM')
    ) {
      throw new AppError(400, 'ASSET_TYPE_MISMATCH', 'Asset content kind does not match asset type.');
    }

    // Force channel consistency for ad copy
    const normalizedContent: AssetContent =
      content.kind === 'AD_COPY' && asset.channel ? { ...content, channel: asset.channel } : content;

    const validation = validateAssetContent(normalizedContent, asset.channel);
    const wasApproved = asset.status === 'APPROVED';

    const updatedAsset = await this.repos.assets.updateWithRevision(asset.id, asset.revision, {
      title: title?.trim() || asset.title,
      content: normalizedContent,
      status: 'DRAFT',
      revision: asset.revision + 1,
      approvedRevision: null,
      validationErrors: validation.errors,
      rejectionReason: null,
      approvedBy: null,
      approvedByEmail: null,
      approvedAt: null
    });

    if (!updatedAsset) {
      throw new AppError(409, 'REVISION_CONFLICT', 'Concurrent asset edit conflict. Please retry.');
    }

    let updatedCampaign = campaign;
    if (campaign.state === 'READY_TO_LAUNCH') {
      updatedCampaign = await this.updateCampaignStrict(campaign, { state: 'ASSETS_GENERATED' });
    }

    await this.logAudit(
      actor,
      'ASSET_UPDATED',
      campaign.id,
      {
        campaignTitle: campaign.brief.title,
        assetTitle: updatedAsset.title,
        summary: wasApproved
          ? `Edited approved asset "${updatedAsset.title}" (rev ${updatedAsset.revision}). Approval reset to DRAFT.`
          : `Saved edits to "${updatedAsset.title}" (rev ${updatedAsset.revision}).`,
        previousStatus: asset.status,
        newStatus: updatedAsset.status,
        validationErrorCount: validation.errors.length
      },
      updatedAsset.id
    );

    return { asset: updatedAsset, campaign: updatedCampaign };
  }

  async regenerateAsset(
    assetId: string,
    actor: AuthUser
  ): Promise<{ asset: AssetEntity; campaign: CampaignEntity }> {
    const { campaign, asset } = await this.getCampaignAndAsset(assetId);
    this.assertNotLaunched(campaign, 'regenerate an asset');

    if (!campaign.approvedPlan) {
      throw new AppError(409, 'PLAN_APPROVAL_REQUIRED', 'Plan must be approved before regenerating assets.');
    }

    const variant = asset.revision;
    let content: AssetContent;
    if (asset.type === 'AD_COPY' && asset.channel) {
      const chPlan = campaign.approvedPlan.channels.find((c) => c.channel === asset.channel);
      content = await this.textGenerator.generateAdCopy({
        brief: campaign.brief,
        channel: asset.channel,
        audience: chPlan?.audience || campaign.brief.targetAudience,
        variant
      });
    } else if (asset.type === 'LANDING_PAGE') {
      content = await this.textGenerator.generateLandingPage({
        brief: campaign.brief,
        selectedChannels: campaign.approvedPlan.channels.map((c) => c.channel),
        variant
      });
    } else {
      content = await this.textGenerator.generateRegistrationForm({
        brief: campaign.brief,
        variant
      });
    }

    const validation = validateAssetContent(content, asset.channel);
    const wasApproved = asset.status === 'APPROVED';

    const updatedAsset = await this.repos.assets.updateWithRevision(asset.id, asset.revision, {
      content,
      status: 'DRAFT',
      revision: asset.revision + 1,
      approvedRevision: null,
      validationErrors: validation.errors,
      rejectionReason: null,
      approvedBy: null,
      approvedByEmail: null,
      approvedAt: null,
      generatedBy: this.textGenerator.providerName
    });

    if (!updatedAsset) {
      throw new AppError(409, 'REVISION_CONFLICT', 'Concurrent asset regeneration conflict. Please retry.');
    }

    let updatedCampaign = campaign;
    if (campaign.state === 'READY_TO_LAUNCH') {
      updatedCampaign = await this.updateCampaignStrict(campaign, { state: 'ASSETS_GENERATED' });
    }

    await this.logAudit(
      actor,
      'ASSET_REGENERATED',
      campaign.id,
      {
        campaignTitle: campaign.brief.title,
        assetTitle: updatedAsset.title,
        summary: wasApproved
          ? `Regenerated approved asset "${updatedAsset.title}" (rev ${updatedAsset.revision}). Approval reset to DRAFT.`
          : `Regenerated "${updatedAsset.title}" (rev ${updatedAsset.revision}).`,
        generator: this.textGenerator.providerName
      },
      updatedAsset.id
    );

    return { asset: updatedAsset, campaign: updatedCampaign };
  }

  async approveAsset(
    assetId: string,
    actor: AuthUser,
    expectedRevision?: number
  ): Promise<{ asset: AssetEntity; campaign: CampaignEntity }> {
    const { campaign, asset } = await this.getCampaignAndAsset(assetId);
    this.assertNotLaunched(campaign, 'approve an asset');

    if (expectedRevision !== undefined && expectedRevision !== asset.revision) {
      throw new AppError(
        409,
        'STALE_APPROVAL',
        'Asset changed since you loaded it. Refresh and review the latest revision before approving.',
        { expectedRevision, currentRevision: asset.revision }
      );
    }

    if (asset.status === 'APPROVED' && asset.approvedRevision === asset.revision) {
      throw new AppError(409, 'ALREADY_APPROVED', 'This revision of the asset is already approved.');
    }

    const validation = validateAssetEntity(asset);
    if (!validation.valid) {
      // Persist latest validation errors on the asset for visibility
      await this.repos.assets.updateWithRevision(asset.id, asset.revision, {
        validationErrors: validation.errors
      });
      throw new AppError(
        422,
        'COMPLIANCE_VALIDATION_FAILED',
        `Cannot approve "${asset.title}" because ${validation.errors.length} compliance or validation error(s) must be fixed first.`,
        { validationErrors: validation.errors }
      );
    }

    const updatedAsset = await this.repos.assets.updateWithRevision(asset.id, asset.revision, {
      status: 'APPROVED',
      approvedRevision: asset.revision,
      validationErrors: [],
      rejectionReason: null,
      approvedBy: actor.id,
      approvedByEmail: actor.email,
      approvedAt: new Date()
    });

    if (!updatedAsset) {
      throw new AppError(409, 'REVISION_CONFLICT', 'Concurrent asset update conflict. Please retry.');
    }

    const allAssets = await this.repos.assets.findByCampaignId(campaign.id);
    const readiness = this.areAllRequiredAssetsApproved(campaign, allAssets);

    let updatedCampaign = campaign;
    if (readiness.ready && campaign.state === 'ASSETS_GENERATED') {
      updatedCampaign = await this.updateCampaignStrict(campaign, { state: 'READY_TO_LAUNCH' });
    }

    await this.logAudit(
      actor,
      'ASSET_APPROVED',
      campaign.id,
      {
        campaignTitle: campaign.brief.title,
        assetTitle: updatedAsset.title,
        summary: `Approved "${updatedAsset.title}" (rev ${updatedAsset.revision}).${readiness.ready ? ' Campaign is now READY_TO_LAUNCH.' : ''}`,
        revision: updatedAsset.revision,
        campaignReadyToLaunch: readiness.ready
      },
      updatedAsset.id
    );

    return { asset: updatedAsset, campaign: updatedCampaign };
  }

  async rejectAsset(
    assetId: string,
    reason: string,
    actor: AuthUser,
    expectedRevision?: number
  ): Promise<{ asset: AssetEntity; campaign: CampaignEntity }> {
    const { campaign, asset } = await this.getCampaignAndAsset(assetId);
    this.assertNotLaunched(campaign, 'reject an asset');

    if (expectedRevision !== undefined && expectedRevision !== asset.revision) {
      throw new AppError(
        409,
        'REVISION_CONFLICT',
        'Asset changed since you loaded it. Refresh before submitting changes.'
      );
    }

    const updatedAsset = await this.repos.assets.updateWithRevision(asset.id, asset.revision, {
      status: 'NEEDS_CHANGES',
      approvedRevision: null,
      rejectionReason: reason,
      approvedBy: null,
      approvedByEmail: null,
      approvedAt: null
    });

    if (!updatedAsset) {
      throw new AppError(409, 'REVISION_CONFLICT', 'Concurrent asset update conflict. Please retry.');
    }

    let updatedCampaign = campaign;
    if (campaign.state === 'READY_TO_LAUNCH') {
      updatedCampaign = await this.updateCampaignStrict(campaign, { state: 'ASSETS_GENERATED' });
    }

    await this.logAudit(
      actor,
      'ASSET_REJECTED',
      campaign.id,
      {
        campaignTitle: campaign.brief.title,
        assetTitle: updatedAsset.title,
        summary: `Requested changes on "${updatedAsset.title}": ${reason}`,
        reason
      },
      updatedAsset.id
    );

    return { asset: updatedAsset, campaign: updatedCampaign };
  }

  async launchCampaign(
    campaignId: string,
    actor: AuthUser,
    expectedVersion?: number
  ): Promise<CampaignEntity> {
    const campaign = await this.requireCampaign(campaignId);

    if (campaign.state === 'LAUNCHED') {
      throw new AppError(409, 'ALREADY_LAUNCHED', 'This campaign has already been launched and cannot be launched again.');
    }

    this.checkExpectedVersion(campaign, expectedVersion);

    if (!campaign.approvedPlan) {
      throw new AppError(409, 'PLAN_APPROVAL_REQUIRED', 'Campaign plan must be approved before launching.');
    }

    if (campaign.state !== 'READY_TO_LAUNCH' && campaign.state !== 'ASSETS_GENERATED') {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Campaign cannot be launched from state "${campaign.state}".`
      );
    }

    // Revalidate ALL required assets on the server before launch
    const assets = await this.repos.assets.findByCampaignId(campaign.id);
    const readiness = this.areAllRequiredAssetsApproved(campaign, assets);
    if (!readiness.ready) {
      throw new AppError(
        409,
        'LAUNCH_GATE_BLOCKED',
        'Launch blocked: every required asset must be approved and pass compliance validation.',
        readiness
      );
    }

    const year = new Date().getUTCFullYear();
    const channelPrefix: Record<ChannelName, string> = {
      'Meta Ads': 'META',
      'Google Search Ads': 'GADS',
      'LinkedIn Ads': 'LINK',
      Retargeting: 'RTGT',
      'YouTube Ads': 'YTBE'
    };

    const launchInfo: LaunchInfo = {
      launchedAt: new Date(),
      launchedBy: actor.id,
      launchedByEmail: actor.email,
      totalBudget: campaign.approvedPlan.totalBudget,
      estimatedRegistrations: campaign.approvedPlan.estimatedRegistrations,
      registrationGoal: campaign.approvedPlan.registrationGoal,
      goalAchievementPct: campaign.approvedPlan.goalAchievementPct,
      channels: campaign.approvedPlan.channels.map((ch) => ({
        channel: ch.channel,
        budget: ch.budget,
        costPerRegistration: ch.costPerRegistration,
        estimatedRegistrations: ch.estimatedRegistrations,
        referenceId: `EDMO-${channelPrefix[ch.channel]}-${year}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`
      })),
      landingPageStatus: 'ACTIVE_SIMULATED',
      registrationFormStatus: 'ACTIVE_SIMULATED',
      simulationNote:
        'Simulated launch only. No external ad platforms were contacted, no ads were submitted, and no real money was spent.'
    };

    const updated = await this.updateCampaignStrict(campaign, {
      state: 'LAUNCHED',
      launchInfo
    });

    await this.logAudit(actor, 'CAMPAIGN_LAUNCHED', updated.id, {
      campaignTitle: campaign.brief.title,
      summary: `Simulated launch completed across ${launchInfo.channels.length} channel(s) ($${launchInfo.totalBudget.toLocaleString()} budget, ${launchInfo.estimatedRegistrations} est. registrations).`,
      referenceIds: launchInfo.channels.map((c) => ({ channel: c.channel, referenceId: c.referenceId })),
      totalBudget: launchInfo.totalBudget,
      estimatedRegistrations: launchInfo.estimatedRegistrations
    });

    return updated;
  }
}
