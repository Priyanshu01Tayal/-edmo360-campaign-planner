export type UserRole = 'MARKETING' | 'ADMISSIONS_ADVISOR';

export const EVENT_TYPES = [
  'Webinar',
  'Virtual Open House',
  'Campus Open House',
  'Information Session',
  'Application Workshop'
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const ACADEMIC_PROGRAMS = [
  'Online MBA',
  'MS Computer Science',
  'MS Data Science',
  'Bachelor of Business Administration',
  'Other'
] as const;
export type AcademicProgram = (typeof ACADEMIC_PROGRAMS)[number];

export const CHANNEL_NAMES = [
  'Meta Ads',
  'LinkedIn Ads',
  'Google Search Ads',
  'Retargeting',
  'YouTube Ads'
] as const;
export type ChannelName = (typeof CHANNEL_NAMES)[number];

export type CampaignState =
  | 'BRIEF_CREATED'
  | 'RECOMMENDATIONS_READY'
  | 'PLAN_APPROVED'
  | 'ASSETS_GENERATED'
  | 'READY_TO_LAUNCH'
  | 'LAUNCHED';

export type AssetType = 'AD_COPY' | 'LANDING_PAGE' | 'REGISTRATION_FORM';
export type AssetStatus = 'DRAFT' | 'NEEDS_CHANGES' | 'APPROVED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
}

export interface EventBrief {
  eventType: EventType;
  program: AcademicProgram;
  title: string;
  date: string;
  time: string;
  timeZone: string;
  targetAudience: string;
  registrationGoal: number;
  paidBudget: number;
}

export interface ChannelRecommendation {
  channel: ChannelName;
  audience: string;
  reason: string;
  suggestedBudget: number;
  costPerRegistration: number;
  estimatedRegistrations: number;
}

export interface SelectedChannelPlan {
  channel: ChannelName;
  audience: string;
  reason: string;
  budget: number;
  costPerRegistration: number;
  estimatedRegistrations: number;
}

export interface PlanMetrics {
  totalBudget: number;
  remainingBudget: number;
  estimatedRegistrations: number;
  registrationGoal: number;
  goalAchievementPct: number;
}

export interface ApprovedPlan extends PlanMetrics {
  channels: SelectedChannelPlan[];
  approvedAt: string;
  approvedBy: string;
  approvedByEmail: string;
  planVersion: number;
}

export interface LaunchInfo {
  launchedAt: string;
  launchedBy: string;
  launchedByEmail: string;
  totalBudget: number;
  estimatedRegistrations: number;
  registrationGoal: number;
  goalAchievementPct: number;
  channels: Array<{
    channel: ChannelName;
    budget: number;
    costPerRegistration: number;
    estimatedRegistrations: number;
    referenceId: string;
  }>;
  landingPageStatus: 'ACTIVE_SIMULATED';
  registrationFormStatus: 'ACTIVE_SIMULATED';
  simulationNote: string;
}

export interface Campaign {
  id: string;
  brief: EventBrief;
  recommendations: ChannelRecommendation[];
  selectedChannels: SelectedChannelPlan[];
  approvedPlan: ApprovedPlan | null;
  state: CampaignState;
  version: number;
  createdBy: string;
  createdByEmail: string;
  launchInfo: LaunchInfo | null;
  createdAt: string;
  updatedAt: string;
  metrics?: PlanMetrics;
  assetSummary?: {
    total: number;
    approved: number;
    draft: number;
    needsChanges: number;
  };
}

export interface AdCopyContent {
  kind: 'AD_COPY';
  channel: ChannelName;
  primaryText?: string;
  introText?: string;
  hook?: string;
  headline: string;
  description: string;
  callToAction: string;
}

export interface LandingPageContent {
  kind: 'LANDING_PAGE';
  universityName: string;
  headline: string;
  subheadline: string;
  eventDescription: string;
  dateTimeLabel: string;
  programSummary: string;
  highlights: string[];
  ctaText: string;
  disclaimer: string;
}

export interface RegistrationFormField {
  id: string;
  label: string;
  type: 'text' | 'email' | 'tel' | 'select' | 'checkbox';
  required: boolean;
  placeholder?: string;
  options?: string[];
  defaultChecked?: boolean;
  disclosure?: string;
  purpose?: 'full_name' | 'email' | 'phone' | 'program' | 'email_consent' | 'custom';
}

export interface RegistrationFormContent {
  kind: 'REGISTRATION_FORM';
  formTitle: string;
  submitButtonText: string;
  privacyNote: string;
  fields: RegistrationFormField[];
}

export type AssetContent = AdCopyContent | LandingPageContent | RegistrationFormContent;

export interface ValidationIssue {
  field: string;
  code: string;
  message: string;
}

export interface Asset {
  id: string;
  campaignId: string;
  type: AssetType;
  channel: ChannelName | null;
  title: string;
  content: AssetContent;
  status: AssetStatus;
  revision: number;
  approvedRevision: number | null;
  validationErrors: ValidationIssue[];
  rejectionReason: string | null;
  approvedBy: string | null;
  approvedByEmail: string | null;
  approvedAt: string | null;
  generatedBy: 'TEMPLATE' | 'LLM';
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  campaignId: string | null;
  assetId: string | null;
  userId: string;
  userEmail: string;
  role: UserRole;
  action: string;
  details: Record<string, unknown>;
  timestamp: string;
}

export interface ChannelSpec {
  channel: ChannelName;
  costPerRegistration: number;
  baseWeight: number;
  leadField?: 'primaryText' | 'introText' | 'hook';
  leadFieldLabel?: string;
  limits: {
    primaryText?: number;
    introText?: number;
    hook?: number;
    headline: number;
    description: number;
    callToAction: number;
  };
  defaultAudienceHint: string;
}

export interface MetaConfig {
  institution: string;
  textGenerator: 'template' | 'llm';
  llmConfigured: boolean;
  channels: ChannelSpec[];
  prohibitedPatterns: Array<{ code: string; label: string }>;
  complianceNote: string;
}
