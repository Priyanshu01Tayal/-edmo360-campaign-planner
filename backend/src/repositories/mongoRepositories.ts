import mongoose from 'mongoose';
import { UserModel, UserDocument } from '../models/User';
import { CampaignModel, CampaignDocument } from '../models/Campaign';
import { AssetModel, AssetDocument } from '../models/Asset';
import { AuditLogModel, AuditLogDocument } from '../models/AuditLog';
import {
  AssetEntity,
  AuditLogEntity,
  CampaignEntity,
  ChannelName,
  UserEntity
} from '../types/domain';
import {
  AssetFilter,
  AuditFilter,
  CampaignFilter,
  Repositories
} from './mongoHelpers';

function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

function mapUser(doc: UserDocument): UserEntity {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    passwordHash: doc.passwordHash,
    role: doc.role,
    title: doc.title,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt
  };
}

function mapCampaign(doc: CampaignDocument): CampaignEntity {
  return {
    id: doc._id.toString(),
    brief: doc.brief,
    recommendations: doc.recommendations || [],
    selectedChannels: doc.selectedChannels || [],
    approvedPlan: doc.approvedPlan || null,
    state: doc.state,
    version: doc.version,
    createdBy: doc.createdBy,
    createdByEmail: doc.createdByEmail,
    launchInfo: doc.launchInfo || null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt
  };
}

function mapAsset(doc: AssetDocument): AssetEntity {
  return {
    id: doc._id.toString(),
    campaignId: doc.campaignId,
    type: doc.type,
    channel: doc.channel ?? null,
    title: doc.title,
    content: doc.content,
    status: doc.status,
    revision: doc.revision,
    approvedRevision: doc.approvedRevision ?? null,
    validationErrors: doc.validationErrors || [],
    rejectionReason: doc.rejectionReason ?? null,
    approvedBy: doc.approvedBy ?? null,
    approvedByEmail: doc.approvedByEmail ?? null,
    approvedAt: doc.approvedAt ?? null,
    generatedBy: doc.generatedBy,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt
  };
}

function mapAudit(doc: AuditLogDocument): AuditLogEntity {
  return {
    id: doc._id.toString(),
    campaignId: doc.campaignId ?? null,
    assetId: doc.assetId ?? null,
    userId: doc.userId,
    userEmail: doc.userEmail,
    role: doc.role,
    action: doc.action,
    details: (doc.details as Record<string, unknown>) || {},
    timestamp: doc.timestamp
  };
}

export function createMongoRepositories(): Repositories {
  return {
    users: {
      async findByEmail(email: string) {
        const doc = await UserModel.findOne({ email: email.toLowerCase().trim() }).exec();
        return doc ? mapUser(doc) : null;
      },
      async findById(id: string) {
        if (!isValidObjectId(id)) return null;
        const doc = await UserModel.findById(id).exec();
        return doc ? mapUser(doc) : null;
      },
      async upsert(user) {
        const doc = await UserModel.findOneAndUpdate(
          { email: user.email.toLowerCase().trim() },
          { $set: { ...user, email: user.email.toLowerCase().trim() } },
          { new: true, upsert: true, setDefaultsOnInsert: true }
        ).exec();
        return mapUser(doc);
      }
    },

    campaigns: {
      async create(data) {
        const doc = await CampaignModel.create({ ...data, version: 1 });
        return mapCampaign(doc);
      },
      async findById(id: string) {
        if (!isValidObjectId(id)) return null;
        const doc = await CampaignModel.findById(id).exec();
        return doc ? mapCampaign(doc) : null;
      },
      async findAll(filter?: CampaignFilter) {
        const query: Record<string, unknown> = {};
        if (filter?.state) query.state = filter.state;
        if (filter?.program) query['brief.program'] = filter.program;
        if (filter?.search) {
          const regex = new RegExp(filter.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
          query.$or = [
            { 'brief.title': regex },
            { 'brief.program': regex },
            { 'brief.eventType': regex },
            { 'brief.targetAudience': regex }
          ];
        }
        const docs = await CampaignModel.find(query).sort({ updatedAt: -1 }).exec();
        return docs.map(mapCampaign);
      },
      async updateWithVersion(id, expectedVersion, updates) {
        if (!isValidObjectId(id)) return null;
        const doc = await CampaignModel.findOneAndUpdate(
          { _id: id, version: expectedVersion },
          {
            $set: updates,
            $inc: { version: 1 }
          },
          { new: true }
        ).exec();
        return doc ? mapCampaign(doc) : null;
      }
    },

    assets: {
      async createMany(assets) {
        const docs = await AssetModel.insertMany(assets);
        return docs.map(mapAsset);
      },
      async findById(id: string) {
        if (!isValidObjectId(id)) return null;
        const doc = await AssetModel.findById(id).exec();
        return doc ? mapAsset(doc) : null;
      },
      async findByCampaignId(campaignId: string) {
        const docs = await AssetModel.find({ campaignId }).sort({ createdAt: 1 }).exec();
        return docs.map(mapAsset);
      },
      async findByCampaignAndChannel(campaignId: string, channel: ChannelName) {
        const doc = await AssetModel.findOne({ campaignId, type: 'AD_COPY', channel }).exec();
        return doc ? mapAsset(doc) : null;
      },
      async updateWithRevision(id, expectedRevision, updates) {
        if (!isValidObjectId(id)) return null;
        const doc = await AssetModel.findOneAndUpdate(
          { _id: id, revision: expectedRevision },
          { $set: updates },
          { new: true }
        ).exec();
        return doc ? mapAsset(doc) : null;
      },
      async deleteByCampaignId(campaignId: string) {
        await AssetModel.deleteMany({ campaignId }).exec();
      }
    },

    audit: {
      async create(entry) {
        const doc = await AuditLogModel.create({
          ...entry,
          timestamp: entry.timestamp ?? new Date()
        });
        return mapAudit(doc);
      },
      async findAll(filter?: AuditFilter) {
        const query: Record<string, unknown> = {};
        if (filter?.campaignId) query.campaignId = filter.campaignId;
        if (filter?.action) query.action = filter.action;
        if (filter?.search) {
          const regex = new RegExp(filter.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
          query.$or = [
            { userEmail: regex },
            { action: regex },
            { campaignId: regex },
            { 'details.summary': regex },
            { 'details.campaignTitle': regex },
            { 'details.assetTitle': regex }
          ];
        }
        const limit = Math.min(Math.max(filter?.limit ?? 200, 1), 500);
        const docs = await AuditLogModel.find(query).sort({ timestamp: -1 }).limit(limit).exec();
        return docs.map(mapAudit);
      },
      async findByCampaignId(campaignId: string) {
        const docs = await AuditLogModel.find({ campaignId }).sort({ timestamp: -1 }).exec();
        return docs.map(mapAudit);
      }
    }
  };
}

export type { AssetFilter };
