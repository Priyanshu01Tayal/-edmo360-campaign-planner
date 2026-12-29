import { ChannelName } from '../types';

export interface ClientChannelLimit {
  primaryText?: number;
  introText?: number;
  hook?: number;
  headline: number;
  description: number;
  callToAction: number;
  leadField?: 'primaryText' | 'introText' | 'hook';
  leadFieldLabel?: string;
}

export const CLIENT_CHANNEL_LIMITS: Record<ChannelName, ClientChannelLimit> = {
  'Meta Ads': {
    leadField: 'primaryText',
    leadFieldLabel: 'Primary Text',
    primaryText: 280,
    headline: 40,
    description: 90,
    callToAction: 30
  },
  'Google Search Ads': {
    headline: 30,
    description: 90,
    callToAction: 25
  },
  'LinkedIn Ads': {
    leadField: 'introText',
    leadFieldLabel: 'Introductory Text',
    introText: 300,
    headline: 70,
    description: 100,
    callToAction: 30
  },
  Retargeting: {
    leadField: 'primaryText',
    leadFieldLabel: 'Primary Text',
    primaryText: 240,
    headline: 40,
    description: 90,
    callToAction: 30
  },
  'YouTube Ads': {
    leadField: 'hook',
    leadFieldLabel: 'Video Hook',
    hook: 160,
    headline: 40,
    description: 90,
    callToAction: 30
  }
};

const PROHIBITED_REGEXES = [
  /\b(guarantee[ds]?|100\s*%|assured|certain)\s+(?:\w+\s+){0,2}(admission|acceptance|admittance|enrollment)\b/i,
  /\b(admission|acceptance|enrollment|admittance)\s+(?:\w+\s+){0,2}(guarantee[ds]?|assured|100\s*%|certain)\b/i,
  /\b(guarantee[ds]?|100\s*%|assured)\s+(?:\w+\s+){0,2}(job|jobs|employment|hire|hiring|offer|offers)\b/i,
  /\b(job|employment)\s+guarantee[ds]?\b/i,
  /\b(guarantee[ds]?|100\s*%|assured)\s+(?:\w+\s+){0,2}placement(s)?\b|\bplacement\s+guarantee[ds]?\b/i,
  /\b(guarantee[ds]?|100\s*%|assured)\s+(?:\w+\s+){0,2}(salary|salaries|income|pay|compensation|raise)\b|\bsalary\s+guarantee[ds]?\b/i,
  /\b(guarantee[ds]?|100\s*%|assured)\s+(?:\w+\s+){0,2}(scholarship|scholarships|financial\s+aid|grant|tuition\s+waiver)\b/i,
  /\b(guarantee[ds]?|100\s*%|assured)\s+(?:\w+\s+){0,2}(career\s+outcome(s)?|promotion(s)?|success)\b/i
];

export function detectProhibitedClaimClient(text?: string): string | null {
  if (!text) return null;
  const normalized = text.replace(/\s+/g, ' ').trim();
  for (const re of PROHIBITED_REGEXES) {
    const match = normalized.match(re);
    if (match) return match[0];
  }
  return null;
}

export const CHANNEL_CPR_MAP: Record<ChannelName, number> = {
  'Meta Ads': 15,
  'Google Search Ads': 20,
  'LinkedIn Ads': 40,
  Retargeting: 12,
  'YouTube Ads': 25
};
