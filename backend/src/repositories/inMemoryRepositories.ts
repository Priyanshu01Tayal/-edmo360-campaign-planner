import crypto from 'crypto';
import {
  AssetEntity,
  AuditLogEntity,
  CampaignEntity,
  ChannelName,
  UserEntity
} from '../types/domain';
import { AuditFilter, CampaignFilter, Repositories } from './types';

function deepClone<T>(val: T): T {
  return structuredClone(val);
}

/**
 * Isolated in-memory repository implementing the exact same contracts and
 * optimistic concurrency checks as MongoRepositories for automated integration tests.
 */
export function createInMemoryRepositories(): Repositories {
  const users = new Map<string, UserEntity>();
  const campaigns = new Map<string, CampaignEntity>();
  const assets = new Map<string, AssetEntity>();
  const auditLogs: AuditLogEntity[] = [];

  const newId = () => crypto.randomBytes(12).toString('hex');

  return {
    users: {
      async findByEmail(email) {
        const normalized = email.toLowerCase().trim();
        for (const u of users.values()) {
          if (u.email === normalized) return deepClone(u);
        }
        return null;
      },
      async findById(id) {
        const found = users.get(id);
        return found ? deepClone(found) : null;
      },
      async upsert(data) {
        const normalized = data.email.toLowerCase().trim();
        for (const u of users.values()) {
          if (u.email === normalized) {
            const updated: UserEntity = {
              ...u,
              ...data,
              email: normalized,
              updatedAt: new Date()
            };
            users.set(u.id, updated);
            return deepClone(updated);
          }
        }
        const now = new Date();
        const created: UserEntity = {
          id: newId(),
          ...data,
          email: normalized,
          createdAt: now,
          updatedAt: now
        };
        users.set(created.id, created);
        return deepClone(created);
      }
    },

    campaigns: {
      async create(data) {
        const now = new Date();
        const created: CampaignEntity = {
          id: newId(),
          ...deepClone(data),
          version: 1,
          createdAt: now,
          updatedAt: now
        };
        campaigns.set(created.id, created);
        return deepClone(created);
      },
      async findById(id) {
        const found = campaigns.get(id);
        return found ? deepClone(found) : null;
      },
      async findAll(filter?: CampaignFilter) {
        let list = Array.from(campaigns.values());
        if (filter?.state) {
          list = list.filter((c) => c.state === filter.state);
        }
        if (filter?.program) {
          list = list.filter((c) => c.brief.program === filter.program);
        }
        if (filter?.search) {
          const q = filter.search.toLowerCase();
          list = list.filter(
            (c) =>
              c.brief.title.toLowerCase().includes(q) ||
              c.brief.program.toLowerCase().includes(q) ||
              c.brief.eventType.toLowerCase().includes(q) ||
              c.brief.targetAudience.toLowerCase().includes(q)
          );
        }
        return list
          .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
          .map((c) => deepClone(c));
      },
      async updateWithVersion(id, expectedVersion, updates) {
        const existing = campaigns.get(id);
        if (!existing || existing.version !== expectedVersion) return null;
        const updated: CampaignEntity = {
          ...existing,
          ...deepClone(updates),
          version: existing.version + 1,
          updatedAt: new Date()
        };
        campaigns.set(id, updated);
        return deepClone(updated);
      }
    },

    assets: {
      async createMany(items) {
        const created: AssetEntity[] = [];
        for (const item of items) {
          const now = new Date();
          const entity: AssetEntity = {
            id: newId(),
            ...deepClone(item),
            createdAt: now,
            updatedAt: now
          };
          assets.set(entity.id, entity);
          created.push(deepClone(entity));
        }
        return created;
      },
      async findById(id) {
        const found = assets.get(id);
        return found ? deepClone(found) : null;
      },
      async findByCampaignId(campaignId) {
        return Array.from(assets.values())
          .filter((a) => a.campaignId === campaignId)
          .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
          .map((a) => deepClone(a));
      },
      async findByCampaignAndChannel(campaignId: string, channel: ChannelName) {
        for (const a of assets.values()) {
          if (a.campaignId === campaignId && a.type === 'AD_COPY' && a.channel === channel) {
            return deepClone(a);
          }
        }
        return null;
      },
      async updateWithRevision(id, expectedRevision, updates) {
        const existing = assets.get(id);
        if (!existing || existing.revision !== expectedRevision) return null;
        const updated: AssetEntity = {
          ...existing,
          ...deepClone(updates),
          updatedAt: new Date()
        };
        assets.set(id, updated);
        return deepClone(updated);
      },
      async deleteByCampaignId(campaignId) {
        for (const [id, a] of assets.entries()) {
          if (a.campaignId === campaignId) assets.delete(id);
        }
      }
    },

    audit: {
      async create(entry) {
        const record: AuditLogEntity = {
          id: newId(),
          campaignId: entry.campaignId ?? null,
          assetId: entry.assetId ?? null,
          userId: entry.userId,
          userEmail: entry.userEmail,
          role: entry.role,
          action: entry.action,
          details: deepClone(entry.details || {}),
          timestamp: entry.timestamp ?? new Date()
        };
        auditLogs.push(record);
        return deepClone(record);
      },
      async findAll(filter?: AuditFilter) {
        let list = [...auditLogs];
        if (filter?.campaignId) list = list.filter((l) => l.campaignId === filter.campaignId);
        if (filter?.action) list = list.filter((l) => l.action === filter.action);
        if (filter?.search) {
          const q = filter.search.toLowerCase();
          list = list.filter(
            (l) =>
              l.userEmail.toLowerCase().includes(q) ||
              l.action.toLowerCase().includes(q) ||
              (l.campaignId ?? '').toLowerCase().includes(q) ||
              JSON.stringify(l.details).toLowerCase().includes(q)
          );
        }
        const limit = Math.min(Math.max(filter?.limit ?? 200, 1), 500);
        return list
          .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
          .slice(0, limit)
          .map((l) => deepClone(l));
      },
      async findByCampaignId(campaignId) {
        return auditLogs
          .filter((l) => l.campaignId === campaignId)
          .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
          .map((l) => deepClone(l));
      }
    }
  };
}
