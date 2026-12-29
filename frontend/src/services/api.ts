import {
  Asset,
  AssetContent,
  AuditLog,
  Campaign,
  ChannelName,
  EventBrief,
  MetaConfig,
  PlanMetrics,
  User
} from '../types';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '/api';

const TOKEN_STORAGE_KEY = 'edmo360_auth_token';

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {})
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.success) {
    const err = payload?.error;
    throw new ApiError(
      res.status,
      err?.code || `HTTP_${res.status}`,
      err?.message || `Request failed with status ${res.status}.`,
      err?.details
    );
  }

  return payload.data as T;
}

export const api = {
  // Auth
  login(email: string, password: string) {
    return request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
  },
  me() {
    return request<{ user: User }>('/auth/me');
  },

  // Health & Meta
  health() {
    return request<{ status: string; database: string; textGenerator: string }>('/health');
  },
  getMetaConfig() {
    return request<MetaConfig>('/meta/config');
  },

  // Campaigns
  listCampaigns(params?: { state?: string; program?: string; search?: string }) {
    const q = new URLSearchParams();
    if (params?.state) q.set('state', params.state);
    if (params?.program) q.set('program', params.program);
    if (params?.search) q.set('search', params.search);
    const qs = q.toString();
    return request<{ campaigns: Campaign[] }>(`/campaigns${qs ? `?${qs}` : ''}`);
  },
  getCampaign(id: string) {
    return request<{ campaign: Campaign; assets: Asset[]; metrics: PlanMetrics }>(`/campaigns/${id}`);
  },
  createCampaign(brief: EventBrief) {
    return request<{ campaign: Campaign }>('/campaigns', {
      method: 'POST',
      body: JSON.stringify(brief)
    });
  },
  updateBrief(id: string, brief: EventBrief) {
    return request<{ campaign: Campaign }>(`/campaigns/${id}/brief`, {
      method: 'PATCH',
      body: JSON.stringify(brief)
    });
  },
  generateRecommendations(id: string) {
    return request<{ campaign: Campaign; metrics: PlanMetrics }>(`/campaigns/${id}/recommendations`, {
      method: 'POST'
    });
  },
  updatePlan(
    id: string,
    selectedChannels: Array<{ channel: ChannelName; budget: number; audience?: string; reason?: string }>,
    expectedVersion?: number
  ) {
    return request<{ campaign: Campaign; metrics: PlanMetrics }>(`/campaigns/${id}/plan`, {
      method: 'PATCH',
      body: JSON.stringify({ selectedChannels, expectedVersion })
    });
  },
  approvePlan(
    id: string,
    selectedChannels: Array<{ channel: ChannelName; budget: number; audience?: string; reason?: string }>,
    expectedVersion?: number
  ) {
    return request<{ campaign: Campaign }>(`/campaigns/${id}/approve-plan`, {
      method: 'POST',
      body: JSON.stringify({ selectedChannels, expectedVersion, confirmed: true })
    });
  },
  generateAssets(id: string) {
    return request<{ campaign: Campaign; assets: Asset[] }>(`/campaigns/${id}/generate-assets`, {
      method: 'POST'
    });
  },
  getAssets(id: string) {
    return request<{ assets: Asset[] }>(`/campaigns/${id}/assets`);
  },
  launchCampaign(id: string, expectedVersion?: number) {
    return request<{ campaign: Campaign }>(`/campaigns/${id}/launch`, {
      method: 'POST',
      body: JSON.stringify({ confirmed: true, expectedVersion })
    });
  },
  getCampaignAudit(id: string) {
    return request<{ logs: AuditLog[] }>(`/campaigns/${id}/audit`);
  },

  // Assets
  updateAsset(id: string, content: AssetContent, expectedRevision?: number) {
    return request<{ asset: Asset; campaign: Campaign }>(`/assets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ content, expectedRevision })
    });
  },
  regenerateAsset(id: string) {
    return request<{ asset: Asset; campaign: Campaign }>(`/assets/${id}/regenerate`, {
      method: 'POST'
    });
  },
  approveAsset(id: string, expectedRevision?: number) {
    return request<{ asset: Asset; campaign: Campaign }>(`/assets/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ expectedRevision })
    });
  },
  rejectAsset(id: string, reason: string, expectedRevision?: number) {
    return request<{ asset: Asset; campaign: Campaign }>(`/assets/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason, expectedRevision })
    });
  },

  // Audit Logs
  listAuditLogs(params?: { campaignId?: string; action?: string; search?: string }) {
    const q = new URLSearchParams();
    if (params?.campaignId) q.set('campaignId', params.campaignId);
    if (params?.action) q.set('action', params.action);
    if (params?.search) q.set('search', params.search);
    const qs = q.toString();
    return request<{ logs: AuditLog[] }>(`/audit${qs ? `?${qs}` : ''}`);
  },

  // Optional Assistant
  sendAssistantMessage(message: string, draftBrief?: Record<string, unknown>, createCampaign = false) {
    return request<{
      reply: string;
      extractedBrief: Record<string, unknown>;
      missingFields: string[];
      readyToCreate: boolean;
      campaign?: Campaign;
    }>('/assistant', {
      method: 'POST',
      body: JSON.stringify({ message, draftBrief, createCampaign })
    });
  },

  // Helper to explicitly verify server-side 403 enforcement from the Advisor restricted screen
  probeProtectedCampaigns() {
    return request<{ campaigns: Campaign[] }>('/campaigns');
  }
};
