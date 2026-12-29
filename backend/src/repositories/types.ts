import {
  AssetEntity,
  AuditAction,
  AuditLogEntity,
  CampaignEntity,
  CampaignState,
  ChannelName,
  UserEntity
} from '../types/domain';

export interface UserRepository {
  findByEmail(email: string): Promise<UserEntity | null>;
  findById(id: string): Promise<UserEntity | null>;
  upsert(user: Omit<UserEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<UserEntity>;
}

export interface CampaignFilter {
  state?: CampaignState;
  program?: string;
  search?: string;
}

export interface CampaignRepository {
  create(
    data: Omit<CampaignEntity, 'id' | 'createdAt' | 'updatedAt' | 'version'>
  ): Promise<CampaignEntity>;
  findById(id: string): Promise<CampaignEntity | null>;
  findAll(filter?: CampaignFilter): Promise<CampaignEntity[]>;
  updateWithVersion(
    id: string,
    expectedVersion: number,
    updates: Partial<Omit<CampaignEntity, 'id' | 'createdAt' | 'updatedAt' | 'version'>>
  ): Promise<CampaignEntity | null>;
}

export interface AssetRepository {
  createMany(assets: Array<Omit<AssetEntity, 'id' | 'createdAt' | 'updatedAt'>>): Promise<AssetEntity[]>;
  findById(id: string): Promise<AssetEntity | null>;
  findByCampaignId(campaignId: string): Promise<AssetEntity[]>;
  findByCampaignAndChannel(campaignId: string, channel: ChannelName): Promise<AssetEntity | null>;
  updateWithRevision(
    id: string,
    expectedRevision: number,
    updates: Partial<Omit<AssetEntity, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<AssetEntity | null>;
  deleteByCampaignId(campaignId: string): Promise<void>;
}

export interface AuditFilter {
  campaignId?: string;
  action?: AuditAction;
  search?: string;
  limit?: number;
}

export interface AuditRepository {
  create(entry: Omit<AuditLogEntity, 'id' | 'timestamp'> & { timestamp?: Date }): Promise<AuditLogEntity>;
  findAll(filter?: AuditFilter): Promise<AuditLogEntity[]>;
  findByCampaignId(campaignId: string): Promise<AuditLogEntity[]>;
}

export interface Repositories {
  users: UserRepository;
  campaigns: CampaignRepository;
  assets: AssetRepository;
  audit: AuditRepository;
}
