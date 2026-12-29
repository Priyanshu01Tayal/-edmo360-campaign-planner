export const USER_ROLES = ['MARKETING', 'ADMISSIONS_ADVISOR'] as const;
export type UserRole = (typeof USER_ROLES)[number];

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

export const CAMPAIGN_STATES = [
  'BRIEF_CREATED',
  'RECOMMENDATIONS_READY',
  'PLAN_APPROVED',
  'ASSETS_GENERATED',
  'READY_TO_LAUNCH',
  'LAUNCHED'
] as const;
export type CampaignState = (typeof CAMPAIGN_STATES)[number];

export const ASSET_TYPES = ['AD_COPY', 'LANDING_PAGE', 'REGISTRATION_FORM'] as const;
export type AssetType = (typeof ASSET_TYPES)[number];

export const ASSET_STATUSES = ['DRAFT', 'NEEDS_CHANGES', 'APPROVED'] as const;
export type AssetStatus = (typeof ASSET_STATUSES)[number];

export const AUDIT_ACTIONS = [
  'BRIEF_CREATED',
  'BRIEF_UPDATED',
  'RECOMMENDATIONS_GENERATED',
  'PLAN_UPDATED',
  'PLAN_INVALIDATED',
  'PLAN_APPROVED',
  'ASSETS_GENERATED',
  'ASSET_UPDATED',
  'ASSET_REGENERATED',
  'ASSET_APPROVED',
  'ASSET_REJECTED',
  'CAMPAIGN_LAUNCHED'
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export interface UserEntity {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  title: string;
  createdAt: Date;
  updatedAt: Date;
}

export type PublicUser = Omit<UserEntity, 'passwordHash'>;

export interface EventBrief {
  eventType: EventType;
  program: AcademicProgram;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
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

export interface ApprovedPlan {
  channels: SelectedChannelPlan[];
  totalBudget: number;
  remainingBudget: number;
  estimatedRegistrations: number;
  registrationGoal: number;
  goalAchievementPct: number;
  approvedAt: Date;
  approvedBy: string;
  approvedByEmail: string;
  planVersion: number;
}

export interface LaunchedChannelRecord {
  channel: ChannelName;
  budget: number;
  costPerRegistration: number;
  estimatedRegistrations: number;
  referenceId: string;
}

export interface LaunchInfo {
  launchedAt: Date;
  launchedBy: string;
  launchedByEmail: string;
  totalBudget: number;
  estimatedRegistrations: number;
  registrationGoal: number;
  goalAchievementPct: number;
  channels: LaunchedChannelRecord[];
  landingPageStatus: 'ACTIVE_SIMULATED';
  registrationFormStatus: 'ACTIVE_SIMULATED';
  simulationNote: string;
}

export interface CampaignEntity {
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
  createdAt: Date;
  updatedAt: Date;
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

export interface AssetEntity {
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
  approvedAt: Date | null;
  generatedBy: 'TEMPLATE' | 'LLM';
  createdAt: Date;
  updatedAt: Date;
}

export interface AuditLogEntity {
  id: string;
  campaignId: string | null;
  assetId: string | null;
  userId: string;
  userEmail: string;
  role: UserRole;
  action: AuditAction;
  details: Record<string, unknown>;
  timestamp: Date;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  title: string;
}
