export type {
  AssetRepository,
  AuditFilter,
  AuditRepository,
  CampaignFilter,
  CampaignRepository,
  Repositories,
  UserRepository
} from './types';

export interface AssetFilter {
  campaignId?: string;
}
