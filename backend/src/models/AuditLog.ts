import mongoose, { Schema, Document } from 'mongoose';
import { AUDIT_ACTIONS, AuditAction, USER_ROLES, UserRole } from '../types/domain';

export interface AuditLogDocument extends Document {
  campaignId: string | null;
  assetId: string | null;
  userId: string;
  userEmail: string;
  role: UserRole;
  action: AuditAction;
  details: Record<string, unknown>;
  timestamp: Date;
}

const auditLogSchema = new Schema<AuditLogDocument>(
  {
    campaignId: { type: String, default: null, index: true },
    assetId: { type: String, default: null },
    userId: { type: String, required: true, index: true },
    userEmail: { type: String, required: true },
    role: { type: String, enum: USER_ROLES, required: true },
    action: { type: String, enum: AUDIT_ACTIONS, required: true, index: true },
    details: { type: Schema.Types.Mixed, default: {} },
    timestamp: { type: Date, default: () => new Date(), required: true, index: true }
  },
  { versionKey: false }
);

auditLogSchema.index({ timestamp: -1 });
auditLogSchema.index({ campaignId: 1, timestamp: -1 });

export const AuditLogModel =
  mongoose.models.AuditLog || mongoose.model<AuditLogDocument>('AuditLog', auditLogSchema);
