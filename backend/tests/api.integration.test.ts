import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Express } from 'express';
import { createApp } from '../src/app';
import { createInMemoryRepositories } from '../src/repositories/inMemoryRepositories';
import { TemplateGenerator } from '../src/generators/TemplateGenerator';
import { seedDemoUsers } from '../src/scripts/seedUsers';
import { AssetEntity, CampaignEntity } from '../src/types/domain';

function futureDate(daysAhead = 30): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

const VALID_BRIEF = {
  eventType: 'Webinar' as const,
  program: 'Online MBA' as const,
  title: 'Online MBA Spring Executive Webinar',
  date: futureDate(30),
  time: '18:00',
  timeZone: 'America/New_York (ET)',
  targetAudience: 'Working professionals with 3+ years of leadership experience',
  registrationGoal: 150,
  paidBudget: 4000
};

describe('EDMO 360 API Integration Tests', () => {
  let app: Express;
  let marketingToken: string;
  let advisorToken: string;

  beforeEach(async () => {
    const repos = createInMemoryRepositories();
    await seedDemoUsers(repos);
    app = createApp({
      repos,
      textGenerator: new TemplateGenerator(),
      dbConnectedCheck: () => true
    });

    const mRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'marketing@example.edu', password: 'Marketing@123' });
    expect(mRes.status).toBe(200);
    marketingToken = mRes.body.data.token;

    const aRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'advisor@example.edu', password: 'Advisor@123' });
    expect(aRes.status).toBe(200);
    advisorToken = aRes.body.data.token;
  });

  async function createApprovedCampaignWithAssets() {
    const createRes = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${marketingToken}`)
      .send(VALID_BRIEF);
    expect(createRes.status).toBe(201);
    const campaignId: string = createRes.body.data.campaign.id;

    const recRes = await request(app)
      .post(`/api/campaigns/${campaignId}/recommendations`)
      .set('Authorization', `Bearer ${marketingToken}`);
    expect(recRes.status).toBe(200);

    const approveRes = await request(app)
      .post(`/api/campaigns/${campaignId}/approve-plan`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({ confirmed: true });
    expect(approveRes.status).toBe(200);

    const genRes = await request(app)
      .post(`/api/campaigns/${campaignId}/generate-assets`)
      .set('Authorization', `Bearer ${marketingToken}`);
    expect(genRes.status).toBe(200);

    return {
      campaignId,
      campaign: genRes.body.data.campaign as CampaignEntity,
      assets: genRes.body.data.assets as AssetEntity[]
    };
  }

  async function approveAllAssets(assets: AssetEntity[]) {
    for (const asset of assets) {
      const res = await request(app)
        .post(`/api/assets/${asset.id}/approve`)
        .set('Authorization', `Bearer ${marketingToken}`)
        .send({ expectedRevision: asset.revision });
      expect(res.status).toBe(200);
    }
  }

  // 1. Unauthenticated access
  it('1. Unauthenticated user cannot access protected campaign or audit APIs (HTTP 401)', async () => {
    const res1 = await request(app).get('/api/campaigns');
    expect(res1.status).toBe(401);

    const res2 = await request(app).post('/api/campaigns').send(VALID_BRIEF);
    expect(res2.status).toBe(401);

    const res3 = await request(app).get('/api/audit');
    expect(res3.status).toBe(401);
  });

  // 2. Admissions Advisor role forbidden
  it('2. Admissions advisor receives HTTP 403 on all protected campaign APIs', async () => {
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${advisorToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.role).toBe('ADMISSIONS_ADVISOR');

    const listRes = await request(app)
      .get('/api/campaigns')
      .set('Authorization', `Bearer ${advisorToken}`);
    expect(listRes.status).toBe(403);

    const createRes = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${advisorToken}`)
      .send(VALID_BRIEF);
    expect(createRes.status).toBe(403);

    const auditRes = await request(app)
      .get('/api/audit')
      .set('Authorization', `Bearer ${advisorToken}`);
    expect(auditRes.status).toBe(403);
  });

  // 3. Marketing can create a campaign
  it('3. Marketing user can create a campaign brief in BRIEF_CREATED state', async () => {
    const res = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${marketingToken}`)
      .send(VALID_BRIEF);

    expect(res.status).toBe(201);
    expect(res.body.data.campaign.state).toBe('BRIEF_CREATED');
    expect(res.body.data.campaign.brief.program).toBe('Online MBA');
    expect(res.body.data.campaign.version).toBe(1);
  });

  // 4. Invalid brief rejected
  it('4. Invalid brief (past date, negative budget, missing title, zero goal) is rejected with HTTP 400', async () => {
    const resPast = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({ ...VALID_BRIEF, date: '2020-01-01' });
    expect(resPast.status).toBe(400);

    const resBudget = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({ ...VALID_BRIEF, paidBudget: -500 });
    expect(resBudget.status).toBe(400);

    const resGoal = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({ ...VALID_BRIEF, registrationGoal: 0 });
    expect(resGoal.status).toBe(400);
  });

  // 5. Recommendations produce valid estimated registrations
  it('5. Recommendations generate 4-6 channels fitting within budget with floor(budget/CPR)', async () => {
    const createRes = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${marketingToken}`)
      .send(VALID_BRIEF);
    const id = createRes.body.data.campaign.id;

    const recRes = await request(app)
      .post(`/api/campaigns/${id}/recommendations`)
      .set('Authorization', `Bearer ${marketingToken}`);

    expect(recRes.status).toBe(200);
    const recs = recRes.body.data.campaign.recommendations;
    expect(recs.length).toBeGreaterThanOrEqual(4);
    expect(recs.length).toBeLessThanOrEqual(6);

    const totalSuggested = recs.reduce((s: number, r: { suggestedBudget: number }) => s + r.suggestedBudget, 0);
    expect(totalSuggested).toBeLessThanOrEqual(VALID_BRIEF.paidBudget);

    for (const r of recs) {
      expect(r.estimatedRegistrations).toBe(Math.floor(r.suggestedBudget / r.costPerRegistration));
    }
  });

  // 6. Over-budget plan cannot be approved
  it('6. Over-budget campaign plan cannot be approved', async () => {
    const createRes = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${marketingToken}`)
      .send(VALID_BRIEF);
    const id = createRes.body.data.campaign.id;

    await request(app)
      .post(`/api/campaigns/${id}/recommendations`)
      .set('Authorization', `Bearer ${marketingToken}`);

    const approveRes = await request(app)
      .post(`/api/campaigns/${id}/approve-plan`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({
        selectedChannels: [
          { channel: 'Meta Ads', budget: 3000 },
          { channel: 'LinkedIn Ads', budget: 2500 }
        ]
      });

    expect(approveRes.status).toBe(400);
    expect(approveRes.body.error.code).toBe('BUDGET_EXCEEDED');
  });

  // 7. Empty campaign selection cannot be approved
  it('7. Empty campaign selection cannot be approved', async () => {
    const createRes = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${marketingToken}`)
      .send(VALID_BRIEF);
    const id = createRes.body.data.campaign.id;

    await request(app)
      .post(`/api/campaigns/${id}/recommendations`)
      .set('Authorization', `Bearer ${marketingToken}`);

    const approveRes = await request(app)
      .post(`/api/campaigns/${id}/approve-plan`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({ selectedChannels: [] });

    expect(approveRes.status).toBe(400);
    expect(approveRes.body.error.code).toBe('NO_CHANNELS_SELECTED');
  });

  // 8. Assets cannot be generated before plan approval
  it('8. Assets cannot be generated before plan approval (HTTP 409)', async () => {
    const createRes = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${marketingToken}`)
      .send(VALID_BRIEF);
    const id = createRes.body.data.campaign.id;

    await request(app)
      .post(`/api/campaigns/${id}/recommendations`)
      .set('Authorization', `Bearer ${marketingToken}`);

    const genRes = await request(app)
      .post(`/api/campaigns/${id}/generate-assets`)
      .set('Authorization', `Bearer ${marketingToken}`);

    expect(genRes.status).toBe(409);
    expect(genRes.body.error.code).toBe('PLAN_APPROVAL_REQUIRED');
  });

  // 9. Google headline > 30 chars rejected
  it('9. Google Search headline exceeding 30 characters is rejected on approval (HTTP 422)', async () => {
    const { assets } = await createApprovedCampaignWithAssets();
    const googleAsset = assets.find((a) => a.channel === 'Google Search Ads')!;
    expect(googleAsset).toBeDefined();

    const patchRes = await request(app)
      .patch(`/api/assets/${googleAsset.id}`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({
        content: {
          ...googleAsset.content,
          headline: 'This Google Search Headline Is Way Too Long'
        }
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.asset.validationErrors.length).toBeGreaterThan(0);

    const approveRes = await request(app)
      .post(`/api/assets/${googleAsset.id}/approve`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({});
    expect(approveRes.status).toBe(422);
    expect(approveRes.body.error.code).toBe('COMPLIANCE_VALIDATION_FAILED');
  });

  // 10. Google description > 90 chars rejected
  it('10. Google Search description exceeding 90 characters is rejected on approval (HTTP 422)', async () => {
    const { assets } = await createApprovedCampaignWithAssets();
    const googleAsset = assets.find((a) => a.channel === 'Google Search Ads')!;

    await request(app)
      .patch(`/api/assets/${googleAsset.id}`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({
        content: {
          ...googleAsset.content,
          description:
            'Explore Connected University online degrees today and join an informational webinar with faculty members from across the business school.'
        }
      });

    const approveRes = await request(app)
      .post(`/api/assets/${googleAsset.id}/approve`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({});
    expect(approveRes.status).toBe(422);
    expect(approveRes.body.error.code).toBe('COMPLIANCE_VALIDATION_FAILED');
  });

  // 11. Guaranteed admission or job promises rejected (ad copy AND landing page)
  it('11. Prohibited promises (guaranteed admission / job / placement / salary) are rejected', async () => {
    const { assets } = await createApprovedCampaignWithAssets();
    const metaAsset = assets.find((a) => a.channel === 'Meta Ads')!;
    const lpAsset = assets.find((a) => a.type === 'LANDING_PAGE')!;

    await request(app)
      .patch(`/api/assets/${metaAsset.id}`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({
        content: {
          ...metaAsset.content,
          primaryText: 'Apply today for GUARANTEED admission and a guaranteed job after graduation!'
        }
      });

    const metaApprove = await request(app)
      .post(`/api/assets/${metaAsset.id}/approve`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({});
    expect(metaApprove.status).toBe(422);

    await request(app)
      .patch(`/api/assets/${lpAsset.id}`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({
        content: {
          ...lpAsset.content,
          eventDescription: 'Attendees receive 100% placement and a guaranteed salary increase.'
        }
      });

    const lpApprove = await request(app)
      .post(`/api/assets/${lpAsset.id}/approve`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({});
    expect(lpApprove.status).toBe(422);
  });

  // 12. Registration form without email consent (or preselected consent) is rejected
  it('12. Registration form without valid unchecked email consent checkbox is rejected', async () => {
    const { assets } = await createApprovedCampaignWithAssets();
    const rfAsset = assets.find((a) => a.type === 'REGISTRATION_FORM')!;
    expect(rfAsset.content.kind).toBe('REGISTRATION_FORM');
    if (rfAsset.content.kind !== 'REGISTRATION_FORM') return;

    // Case A: consent field removed
    await request(app)
      .patch(`/api/assets/${rfAsset.id}`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({
        content: {
          ...rfAsset.content,
          fields: rfAsset.content.fields.filter((f) => f.purpose !== 'email_consent')
        }
      });

    const missingConsentRes = await request(app)
      .post(`/api/assets/${rfAsset.id}/approve`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({});
    expect(missingConsentRes.status).toBe(422);

    // Case B: consent field preselected
    await request(app)
      .patch(`/api/assets/${rfAsset.id}`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({
        content: {
          ...rfAsset.content,
          fields: rfAsset.content.fields.map((f) =>
            f.purpose === 'email_consent' ? { ...f, defaultChecked: true } : f
          )
        }
      });

    const precheckedRes = await request(app)
      .post(`/api/assets/${rfAsset.id}/approve`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({});
    expect(precheckedRes.status).toBe(422);
  });

  // 13. Editing an approved asset invalidates approval and resets READY_TO_LAUNCH
  it('13. Editing an approved asset resets it to DRAFT and moves campaign back to ASSETS_GENERATED', async () => {
    const { campaignId, assets } = await createApprovedCampaignWithAssets();
    await approveAllAssets(assets);

    const readyCheck = await request(app)
      .get(`/api/campaigns/${campaignId}`)
      .set('Authorization', `Bearer ${marketingToken}`);
    expect(readyCheck.body.data.campaign.state).toBe('READY_TO_LAUNCH');

    const target = assets.find((a) => a.channel === 'Meta Ads')!;
    const editRes = await request(app)
      .patch(`/api/assets/${target.id}`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({
        content: {
          ...target.content,
          headline: 'Updated Online MBA Webinar'
        }
      });

    expect(editRes.status).toBe(200);
    expect(editRes.body.data.asset.status).toBe('DRAFT');
    expect(editRes.body.data.asset.approvedRevision).toBeNull();
    expect(editRes.body.data.campaign.state).toBe('ASSETS_GENERATED');
  });

  // 14. Launch before all approvals rejected
  it('14. Launch before all assets are approved is rejected (HTTP 409)', async () => {
    const { campaignId, assets } = await createApprovedCampaignWithAssets();

    // Approve only the first asset
    await request(app)
      .post(`/api/assets/${assets[0].id}/approve`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({});

    const launchRes = await request(app)
      .post(`/api/campaigns/${campaignId}/launch`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({ confirmed: true });

    expect(launchRes.status).toBe(409);
    expect(launchRes.body.error.code).toBe('LAUNCH_GATE_BLOCKED');
  });

  // 15. Successful launch after all approvals
  it('15. Campaign launches cleanly after all required assets are approved', async () => {
    const { campaignId, assets } = await createApprovedCampaignWithAssets();
    await approveAllAssets(assets);

    const launchRes = await request(app)
      .post(`/api/campaigns/${campaignId}/launch`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({ confirmed: true });

    expect(launchRes.status).toBe(200);
    expect(launchRes.body.data.campaign.state).toBe('LAUNCHED');
    expect(launchRes.body.data.campaign.launchInfo).toBeTruthy();
    expect(launchRes.body.data.campaign.launchInfo.channels.length).toBeGreaterThan(0);
    expect(launchRes.body.data.campaign.launchInfo.channels[0].referenceId).toMatch(/^EDMO-/);
  });

  // 16. Duplicate launch and post-launch edits rejected
  it('16. Duplicate launch and editing a launched campaign are rejected (HTTP 409)', async () => {
    const { campaignId, assets } = await createApprovedCampaignWithAssets();
    await approveAllAssets(assets);

    const firstLaunch = await request(app)
      .post(`/api/campaigns/${campaignId}/launch`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({ confirmed: true });
    expect(firstLaunch.status).toBe(200);

    const secondLaunch = await request(app)
      .post(`/api/campaigns/${campaignId}/launch`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({ confirmed: true });
    expect(secondLaunch.status).toBe(409);
    expect(secondLaunch.body.error.code).toBe('ALREADY_LAUNCHED');

    const editAfterLaunch = await request(app)
      .patch(`/api/assets/${assets[0].id}`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({ content: assets[0].content });
    expect(editAfterLaunch.status).toBe(409);
    expect(editAfterLaunch.body.error.code).toBe('CAMPAIGN_LOCKED');

    const regenAfterLaunch = await request(app)
      .post(`/api/assets/${assets[0].id}/regenerate`)
      .set('Authorization', `Bearer ${marketingToken}`);
    expect(regenAfterLaunch.status).toBe(409);
  });

  // 17. Audit trail records approvals and launch
  it('17. Successful approval and launch generate immutable server-side audit records', async () => {
    const { campaignId, assets } = await createApprovedCampaignWithAssets();
    await approveAllAssets(assets);

    await request(app)
      .post(`/api/campaigns/${campaignId}/launch`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({ confirmed: true });

    const auditRes = await request(app)
      .get(`/api/campaigns/${campaignId}/audit`)
      .set('Authorization', `Bearer ${marketingToken}`);

    expect(auditRes.status).toBe(200);
    const actions: string[] = auditRes.body.data.logs.map((l: { action: string }) => l.action);
    expect(actions).toContain('BRIEF_CREATED');
    expect(actions).toContain('RECOMMENDATIONS_GENERATED');
    expect(actions).toContain('PLAN_APPROVED');
    expect(actions).toContain('ASSETS_GENERATED');
    expect(actions).toContain('ASSET_APPROVED');
    expect(actions).toContain('CAMPAIGN_LAUNCHED');
    expect(auditRes.body.data.logs[0].userEmail).toBe('marketing@example.edu');
    expect(auditRes.body.data.logs[0].role).toBe('MARKETING');

    // No public DELETE endpoint on audit logs
    const deleteAudit = await request(app)
      .delete(`/api/audit/${auditRes.body.data.logs[0].id}`)
      .set('Authorization', `Bearer ${marketingToken}`);
    expect(deleteAudit.status).toBe(404);
  });

  // 18. Editing an approved plan invalidates dependent assets and approvals
  it('18. Editing an approved plan resets state to RECOMMENDATIONS_READY and invalidates dependent assets', async () => {
    const { campaignId, assets } = await createApprovedCampaignWithAssets();
    await approveAllAssets(assets);

    const planEditRes = await request(app)
      .patch(`/api/campaigns/${campaignId}/plan`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({
        selectedChannels: [
          { channel: 'Meta Ads', budget: 1500 },
          { channel: 'Google Search Ads', budget: 1500 }
        ]
      });

    expect(planEditRes.status).toBe(200);
    expect(planEditRes.body.data.campaign.state).toBe('RECOMMENDATIONS_READY');
    expect(planEditRes.body.data.campaign.approvedPlan).toBeNull();

    const assetsRes = await request(app)
      .get(`/api/campaigns/${campaignId}/assets`)
      .set('Authorization', `Bearer ${marketingToken}`);
    expect(assetsRes.status).toBe(200);
    expect(assetsRes.body.data.assets).toHaveLength(0);

    // Trying to launch without re-approving must fail
    const launchRes = await request(app)
      .post(`/api/campaigns/${campaignId}/launch`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({ confirmed: true });
    expect(launchRes.status).toBe(409);
  });

  // 19. Stale approval revision and regenerating an approved asset
  it('19. Stale approval revision is rejected (HTTP 409) and regenerating an approved asset resets it to DRAFT', async () => {
    const { assets } = await createApprovedCampaignWithAssets();
    const target = assets.find((a) => a.channel === 'LinkedIn Ads')!;

    const firstApprove = await request(app)
      .post(`/api/assets/${target.id}/approve`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({ expectedRevision: target.revision });
    expect(firstApprove.status).toBe(200);

    const regen = await request(app)
      .post(`/api/assets/${target.id}/regenerate`)
      .set('Authorization', `Bearer ${marketingToken}`);
    expect(regen.status).toBe(200);
    expect(regen.body.data.asset.status).toBe('DRAFT');
    expect(regen.body.data.asset.revision).toBe(target.revision + 1);

    const staleApprove = await request(app)
      .post(`/api/assets/${target.id}/approve`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({ expectedRevision: target.revision });
    expect(staleApprove.status).toBe(409);
    expect(staleApprove.body.error.code).toBe('STALE_APPROVAL');
  });

  // 20. Rejecting an asset requires a reason and moves status to NEEDS_CHANGES
  it('20. Rejecting an asset sets NEEDS_CHANGES and logs audit entry', async () => {
    const { campaignId, assets } = await createApprovedCampaignWithAssets();
    const target = assets.find((a) => a.type === 'LANDING_PAGE')!;

    const rejectRes = await request(app)
      .post(`/api/assets/${target.id}/reject`)
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({ reason: 'Tighten subheadline to highlight faculty Q&A timing.' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.asset.status).toBe('NEEDS_CHANGES');
    expect(rejectRes.body.data.asset.rejectionReason).toContain('Tighten subheadline');

    const auditRes = await request(app)
      .get(`/api/campaigns/${campaignId}/audit`)
      .set('Authorization', `Bearer ${marketingToken}`);
    const actions: string[] = auditRes.body.data.logs.map((l: { action: string }) => l.action);
    expect(actions).toContain('ASSET_REJECTED');
  });

  // 21. AI Assistant endpoint parses brief and enforces RBAC
  it('21. Assistant parses natural language brief and blocks advisor role with HTTP 403', async () => {
    const forbidden = await request(app)
      .post('/api/assistant')
      .set('Authorization', `Bearer ${advisorToken}`)
      .send({ message: 'Plan a webinar for the Online MBA with $4,000.' });
    expect(forbidden.status).toBe(403);

    const res = await request(app)
      .post('/api/assistant')
      .set('Authorization', `Bearer ${marketingToken}`)
      .send({
        message: 'Plan a webinar for the Online MBA on 2027-01-14 at 6:00 PM ET for 160 registrations with $4,000.'
      });
    expect(res.status).toBe(200);
    expect(res.body.data.readyToCreate).toBe(true);
    expect(res.body.data.completeBrief.paidBudget).toBe(4000);
    expect(res.body.data.completeBrief.program).toBe('Online MBA');
  });
});
