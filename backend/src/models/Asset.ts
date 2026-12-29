import mongoose, { Schema, Document } from 'mongoose';
import {
  ASSET_STATUSES,
  ASSET_TYPES,
  AssetContent,
  AssetStatus,
  AssetType,
  ChannelName,
  ValidationIssue
} from '../types/domain';

export interface AssetDocument extends Document {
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

const validationIssueSchema = new Schema<ValidationIssue>(
  {
    field: { type: String, required: true },
    code: { type: String, required: true },
    message: { type: String, required: true }
  },
  { _id: false }
);

const assetSchema = new Schema<AssetDocument>(
  {
    campaignId: { type: String, required: true, index: true },
    type: { type: String, enum: ASSET_TYPES, required: true },
    channel: { type: String, default: null },
    title: { type: String, required: true },
    content: { type: Schema.Types.Mixed, required: true },
    status: { type: String, enum: ASSET_STATUSES, default: 'DRAFT', required: true },
    revision: { type: Number, default: 1, required: true },
    approvedRevision: { type: Number, default: null },
    validationErrors: { type: [validationIssueSchema], default: [] },
    rejectionReason: { type: String, default: null },
    approvedBy: { type: String, default: null },
    approvedByEmail: { type: String, default: null },
    approvedAt: { type: Date, default: null },
    generatedBy: { type: String, enum: ['TEMPLATE', 'LLM'], default: 'TEMPLATE', required: true }
  },
  { timestamps: true }
);

assetSchema.index({ campaignId: 1, type: 1, channel: 1 }, { unique: true });

export const AssetModel = mongoose.models.Asset || mongoose.model<AssetDocument>('Asset', assetSchema);
