import { connectDatabase, disconnectDatabase } from '../config/db';
import { env } from '../config/env';
import { createMongoRepositories } from '../repositories/mongoRepositories';
import { TemplateGenerator } from '../generators/TemplateGenerator';
import { CampaignService } from '../services/campaignService';
import { AuthUser } from '../types/domain';
import { seedDemoUsers } from './seedUsers';

function futureDate(daysAhead: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

async function seed(): Promise<void> {
  console.log('[Seed] Connecting to MongoDB...');
  await connectDatabase(env.mongodbUri);

  const repos = createMongoRepositories();
  const generator = new TemplateGenerator();
  const campaignService = new CampaignService(repos, generator);

  const { marketing } = await seedDemoUsers(repos);
  const actor: AuthUser = {
    id: marketing.id,
    email: marketing.email,
    name: marketing.name,
    role: marketing.role,
    title: marketing.title
  };

  const existing = await repos.campaigns.findAll();
  const existingTitles = new Set(existing.map((c) => c.brief.title));

  // Sample 1: Fully LAUNCHED campaign
  const title1 = 'Online MBA Spring Executive Webinar';
  if (!existingTitles.has(title1)) {
    const c1 = await campaignService.createCampaign(
      {
        eventType: 'Webinar',
        program: 'Online MBA',
        title: title1,
        date: futureDate(18),
        time: '18:00',
        timeZone: 'America/New_York (ET)',
        targetAudience: 'Mid-career professionals and team leads with 3–10 years of work experience',
        registrationGoal: 190,
        paidBudget: 4000
      },
      actor
    );
    await campaignService.generateCampaignRecommendations(c1.id, actor);
    await campaignService.approvePlan(c1.id, actor);
    const gen1 = await campaignService.generateAssets(c1.id, actor);
    for (const asset of gen1.assets) {
      await campaignService.approveAsset(asset.id, actor, asset.revision);
    }
    const latest1 = await repos.campaigns.findById(c1.id);
    if (latest1) {
      await campaignService.launchCampaign(latest1.id, actor, latest1.version);
    }
    console.log(`[Seed] Created LAUNCHED sample campaign: ${title1}`);
  } else {
    console.log(`[Seed] Skipped existing sample campaign: ${title1}`);
  }

  // Sample 2: READY_TO_LAUNCH campaign (reviewers can click Launch immediately)
  const title2 = 'MS Data Science Virtual Open House';
  if (!existingTitles.has(title2)) {
    const c2 = await campaignService.createCampaign(
      {
        eventType: 'Virtual Open House',
        program: 'MS Data Science',
        title: title2,
        date: futureDate(28),
        time: '17:30',
        timeZone: 'America/Chicago (CT)',
        targetAudience: 'Data analysts, software developers, and quantitative graduates exploring AI & ML',
        registrationGoal: 120,
        paidBudget: 3000
      },
      actor
    );
    await campaignService.generateCampaignRecommendations(c2.id, actor);
    await campaignService.approvePlan(c2.id, actor);
    const gen2 = await campaignService.generateAssets(c2.id, actor);
    for (const asset of gen2.assets) {
      await campaignService.approveAsset(asset.id, actor, asset.revision);
    }
    console.log(`[Seed] Created READY_TO_LAUNCH sample campaign: ${title2}`);
  } else {
    console.log(`[Seed] Skipped existing sample campaign: ${title2}`);
  }

  // Sample 3: RECOMMENDATIONS_READY campaign (reviewers can adjust budgets & approve)
  const title3 = 'MS Computer Science Application Workshop';
  if (!existingTitles.has(title3)) {
    const c3 = await campaignService.createCampaign(
      {
        eventType: 'Application Workshop',
        program: 'MS Computer Science',
        title: title3,
        date: futureDate(35),
        time: '19:00',
        timeZone: 'America/Los_Angeles (PT)',
        targetAudience: 'Prospective graduate applicants preparing technical portfolios and statements of purpose',
        registrationGoal: 150,
        paidBudget: 2500
      },
      actor
    );
    await campaignService.generateCampaignRecommendations(c3.id, actor);
    console.log(`[Seed] Created RECOMMENDATIONS_READY sample campaign: ${title3}`);
  } else {
    console.log(`[Seed] Skipped existing sample campaign: ${title3}`);
  }

  await disconnectDatabase();
  console.log('[Seed] Done.');
}

seed().catch((err) => {
  console.error('[Seed] Error:', err);
  process.exit(1);
});
