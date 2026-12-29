import mongoose, { Schema, Document } from 'mongoose';
import {
  ACADEMIC_PROGRAMS,
  CAMPAIGN_STATES,
  CHANNEL_NAMES,
  CampaignState,
  ChannelRecommendation,
  EventBrief,
  LaunchInfo,
  SelectedChannelPlan,
  ApprovedPlan
} from '../types/domain';

export interface CampaignDocument extends Document {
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

const briefSchema = new Schema<EventBrief>(
  {
    eventType: { type: String, required: true },
    program: { type: String, enum: ACADEMIC_PROGRAMS, required: true },
    title: { type: String, required: true, trim: true },
    date: { type: String, required: true },
    time: { type: String, required: true },
    timeZone: { type: String, required: true },
    targetAudience: { type: String, required: true, trim: true },
    registrationGoal: { type: Number, required: true, min: 1 },
    paidBudget: { type: Number, required: true, min: 1 }
  },
  { _id: false }
);

const recommendationSchema = new Schema<ChannelRecommendation>(
  {
    channel: { type: String, enum: CHANNEL_NAMES, required: true },
    audience: { type: String, required: true },
    reason: { type: String, required: true },
    suggestedBudget: { type: Number, required: true, min: 0 },
    costPerRegistration: { type: Number, required: true, min: 1 },
    estimatedRegistrations: { type: Number, required: true, min: 0 }
  },
  { _id: false }
);

const selectedChannelSchema = new Schema<SelectedChannelPlan>(
  {
    channel: { type: String, enum: CHANNEL_NAMES, required: true },
    audience: { type: String, required: true },
    reason: { type: String, required: true },
    budget: { type: Number, required: true, min: 0 },
    costPerRegistration: { type: Number, required: true, min: 1 },
    estimatedRegistrations: { type: Number, required: true, min: 0 }
  },
  { _id: false }
);

const approvedPlanSchema = new Schema<ApprovedPlan>(
  {
    channels: { type: [selectedChannelSchema], required: true },
    totalBudget: { type: Number, required: true },
    remainingBudget: { type: Number, required: true },
    estimatedRegistrations: { type: Number, required: true },
    registrationGoal: { type: Number, required: true },
    goalAchievementPct: { type: Number, required: true },
    approvedAt: { type: Date, required: true },
    approvedBy: { type: String, required: true },
    approvedByEmail: { type: String, required: true },
    planVersion: { type: Number, required: true }
  },
  { _id: false }
);

const launchedChannelSchema = new Schema(
  {
    channel: { type: String, enum: CHANNEL_NAMES, required: true },
    budget: { type: Number, required: true },
    costPerRegistration: { type: Number, required: true },
    estimatedRegistrations: { type: Number, required: true },
    referenceId: { type: String, required: true }
  },
  { _id: false }
);

const launchInfoSchema = new Schema<LaunchInfo>(
  {
    launchedAt: { type: Date, required: true },
    launchedBy: { type: String, required: true },
    launchedByEmail: { type: String, required: true },
    totalBudget: { type: Number, required: true },
    estimatedRegistrations: { type: Number, required: true },
    registrationGoal: { type: Number, required: true },
    goalAchievementPct: { type: Number, required: true },
    channels: { type: [launchedChannelSchema], required: true },
    landingPageStatus: { type: String, enum: ['ACTIVE_SIMULATED'], required: true },
    registrationFormStatus: { type: String, enum: ['ACTIVE_SIMULATED'], required: true },
    simulationNote: { type: String, required: true }
  },
  { _id: false }
);

const campaignSchema = new Schema<CampaignDocument>(
  {
    brief: { type: briefSchema, required: true },
    recommendations: { type: [recommendationSchema], default: [] },
    selectedChannels: { type: [selectedChannelSchema], default: [] },
    approvedPlan: { type: approvedPlanSchema, default: null },
    state: { type: String, enum: CAMPAIGN_STATES, default: 'BRIEF_CREATED', required: true },
    version: { type: Number, default: 1, required: true },
    createdBy: { type: String, required: true, index: true },
    createdByEmail: { type: String, required: true },
    launchInfo: { type: launchInfoSchema, default: null }
  },
  { timestamps: true }
);

campaignSchema.index({ state: 1, updatedAt: -1 });
campaignSchema.index({ 'brief.program': 1 });
campaignSchema.index({ updatedAt: -1 });

export const CampaignModel =
  mongoose.models.Campaign || mongoose.model<CampaignDocument>('Campaign', campaignSchema);
