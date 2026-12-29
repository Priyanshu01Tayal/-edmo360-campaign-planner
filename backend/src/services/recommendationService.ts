import { ChannelName, ChannelRecommendation, EventBrief } from '../types/domain';
import { CHANNEL_SPECS, estimateRegistrations } from './channelConfig';

function getChannelWeights(brief: EventBrief): Record<ChannelName, number> {
  // Tailor weights based on program & event format while keeping sensible marketing logic
  const weights: Record<ChannelName, number> = {
    'Meta Ads': CHANNEL_SPECS['Meta Ads'].baseWeight,
    'Google Search Ads': CHANNEL_SPECS['Google Search Ads'].baseWeight,
    'LinkedIn Ads': CHANNEL_SPECS['LinkedIn Ads'].baseWeight,
    Retargeting: CHANNEL_SPECS.Retargeting.baseWeight,
    'YouTube Ads': CHANNEL_SPECS['YouTube Ads'].baseWeight
  };

  if (brief.program === 'Online MBA' || brief.program === 'MS Data Science') {
    weights['LinkedIn Ads'] += 0.08;
    weights['YouTube Ads'] -= 0.04;
    weights['Meta Ads'] -= 0.04;
  } else if (brief.program === 'MS Computer Science') {
    weights['Google Search Ads'] += 0.07;
    weights['LinkedIn Ads'] += 0.03;
    weights['Meta Ads'] -= 0.05;
    weights['YouTube Ads'] -= 0.05;
  } else if (brief.program === 'Bachelor of Business Administration') {
    weights['Meta Ads'] += 0.08;
    weights['YouTube Ads'] += 0.06;
    weights['LinkedIn Ads'] -= 0.14;
  }

  if (brief.eventType === 'Application Workshop') {
    weights.Retargeting += 0.08;
    weights['Google Search Ads'] += 0.04;
    weights['YouTube Ads'] -= 0.06;
    weights['Meta Ads'] -= 0.06;
  } else if (brief.eventType === 'Campus Open House') {
    weights['Meta Ads'] += 0.05;
    weights['YouTube Ads'] += 0.04;
    weights['LinkedIn Ads'] -= 0.09;
  }

  // Ensure positive floor
  (Object.keys(weights) as ChannelName[]).forEach((ch) => {
    weights[ch] = Math.max(0.05, weights[ch]);
  });

  return weights;
}

function buildReason(channel: ChannelName, brief: EventBrief): string {
  const prog = brief.program;
  const evt = brief.eventType.toLowerCase();

  switch (channel) {
    case 'Google Search Ads':
      return `Captures high-intent prospective students actively searching for ${prog} programs and upcoming ${evt} dates.`;
    case 'Meta Ads':
      return `Drives scalable awareness and cost-efficient registrations for the ${prog} ${evt} across lookalike and interest audiences.`;
    case 'LinkedIn Ads':
      return `Targets career-focused professionals and decision-makers whose roles align strongly with ${prog} admissions goals.`;
    case 'Retargeting':
      return `Re-engages recent Connected University website visitors and partial inquiry starters at the lowest projected cost per registration.`;
    case 'YouTube Ads':
      return `Builds program credibility through short faculty and student story placements ahead of the ${evt}.`;
  }
}

function buildAudience(channel: ChannelName, brief: EventBrief): string {
  const base = brief.targetAudience.trim();
  switch (channel) {
    case 'Google Search Ads':
      return `${base} — active program & admissions keyword searchers`;
    case 'Meta Ads':
      return `${base} — lookalike & higher-education interest segments`;
    case 'LinkedIn Ads':
      return `${base} — job-title, seniority & industry targeting`;
    case 'Retargeting':
      return `Connected University site visitors & incomplete form starters (30-day window)`;
    case 'YouTube Ads':
      return `${base} — in-market graduate/undergraduate education viewers`;
  }
}

export function generateRecommendations(brief: EventBrief): ChannelRecommendation[] {
  const weights = getChannelWeights(brief);

  // Select 5 channels when budget >= $1,500, otherwise top 4 to avoid over-fragmenting spend
  const sorted = (Object.keys(weights) as ChannelName[]).sort((a, b) => weights[b] - weights[a]);
  const selected = brief.paidBudget >= 1500 ? sorted : sorted.slice(0, 4);

  const totalWeight = selected.reduce((sum, ch) => sum + weights[ch], 0);
  const roundingUnit = brief.paidBudget >= 500 ? 50 : 10;

  // Allocate rounded budgets guaranteed to be <= brief.paidBudget
  const rawBudgets = selected.map((ch) => {
    const share = (brief.paidBudget * weights[ch]) / totalWeight;
    return Math.floor(share / roundingUnit) * roundingUnit;
  });

  // Distribute leftover rounded units to highest-efficiency/priority channels without exceeding budget
  let allocated = rawBudgets.reduce((sum, b) => sum + b, 0);
  let idx = 0;
  while (allocated + roundingUnit <= brief.paidBudget && idx < 200) {
    rawBudgets[idx % selected.length] += roundingUnit;
    allocated += roundingUnit;
    idx += 1;
  }

  // If very tiny budget left all zeros, put full budget on top channel
  if (allocated === 0 && brief.paidBudget > 0) {
    rawBudgets[0] = Math.floor(brief.paidBudget);
  }

  return selected.map((channel, i) => {
    const spec = CHANNEL_SPECS[channel];
    const suggestedBudget = rawBudgets[i];
    return {
      channel,
      audience: buildAudience(channel, brief),
      reason: buildReason(channel, brief),
      suggestedBudget,
      costPerRegistration: spec.costPerRegistration,
      estimatedRegistrations: estimateRegistrations(suggestedBudget, spec.costPerRegistration)
    };
  });
}

export interface ComputedPlanMetrics {
  totalBudget: number;
  remainingBudget: number;
  estimatedRegistrations: number;
  registrationGoal: number;
  goalAchievementPct: number;
}

export function computePlanMetrics(
  selected: Array<{ budget: number; costPerRegistration: number }>,
  brief: EventBrief
): ComputedPlanMetrics {
  const totalBudget = Math.round(selected.reduce((sum, ch) => sum + ch.budget, 0) * 100) / 100;
  const remainingBudget = Math.round((brief.paidBudget - totalBudget) * 100) / 100;
  const estimatedRegistrations = selected.reduce(
    (sum, ch) => sum + estimateRegistrations(ch.budget, ch.costPerRegistration),
    0
  );
  const goalAchievementPct =
    brief.registrationGoal > 0 ? Math.round((estimatedRegistrations / brief.registrationGoal) * 100) : 0;

  return {
    totalBudget,
    remainingBudget,
    estimatedRegistrations,
    registrationGoal: brief.registrationGoal,
    goalAchievementPct
  };
}
