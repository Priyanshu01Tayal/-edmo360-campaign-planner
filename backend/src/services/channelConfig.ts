import { ChannelName } from '../types/domain';

export interface ChannelLimits {
  primaryText?: number;
  introText?: number;
  hook?: number;
  headline: number;
  description: number;
  callToAction: number;
}

export interface ChannelSpec {
  channel: ChannelName;
  /** Fictional cost-per-registration assumption in USD for Connected University planning */
  costPerRegistration: number;
  /** Default relative weight used by the recommendation engine */
  baseWeight: number;
  /** Fictional demo character limits; Google Search matches strict 30/90 platform limits */
  limits: ChannelLimits;
  /** Copy field layout rendered in the UI */
  leadField?: 'primaryText' | 'introText' | 'hook';
  leadFieldLabel?: string;
  defaultAudienceHint: string;
}

export const CHANNEL_SPECS: Record<ChannelName, ChannelSpec> = {
  'Meta Ads': {
    channel: 'Meta Ads',
    costPerRegistration: 15,
    baseWeight: 0.25,
    leadField: 'primaryText',
    leadFieldLabel: 'Primary Text',
    limits: {
      primaryText: 280,
      headline: 40,
      description: 90,
      callToAction: 30
    },
    defaultAudienceHint: 'Working professionals & degree seekers aged 24–42 with career-growth interests'
  },
  'Google Search Ads': {
    channel: 'Google Search Ads',
    costPerRegistration: 20,
    baseWeight: 0.28,
    limits: {
      headline: 30,
      description: 90,
      callToAction: 25
    },
    defaultAudienceHint: 'High-intent searchers actively querying accredited degree programs and events'
  },
  'LinkedIn Ads': {
    channel: 'LinkedIn Ads',
    costPerRegistration: 40,
    baseWeight: 0.22,
    leadField: 'introText',
    leadFieldLabel: 'Introductory Text',
    limits: {
      introText: 300,
      headline: 70,
      description: 100,
      callToAction: 30
    },
    defaultAudienceHint: 'Mid-career managers, analysts, and technical leads looking for graduate advancement'
  },
  Retargeting: {
    channel: 'Retargeting',
    costPerRegistration: 12,
    baseWeight: 0.12,
    leadField: 'primaryText',
    leadFieldLabel: 'Primary Text',
    limits: {
      primaryText: 240,
      headline: 40,
      description: 90,
      callToAction: 30
    },
    defaultAudienceHint: 'Recent program page visitors and incomplete inquiry form starters (last 30 days)'
  },
  'YouTube Ads': {
    channel: 'YouTube Ads',
    costPerRegistration: 25,
    baseWeight: 0.13,
    leadField: 'hook',
    leadFieldLabel: 'Video Hook (Opening Script)',
    limits: {
      hook: 160,
      headline: 40,
      description: 90,
      callToAction: 30
    },
    defaultAudienceHint: 'Prospective students researching flexible degrees, faculty insights, and campus life'
  }
};

export function estimateRegistrations(budget: number, costPerRegistration: number): number {
  if (!Number.isFinite(budget) || budget <= 0 || !Number.isFinite(costPerRegistration) || costPerRegistration <= 0) {
    return 0;
  }
  return Math.floor(budget / costPerRegistration);
}
