import { CampaignState, AssetStatus } from '../types';

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0
  }).format(amount || 0);
}

export function formatDate(isoDate: string): string {
  if (!isoDate) return '—';
  const d = isoDate.length === 10 ? new Date(`${isoDate}T12:00:00Z`) : new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: isoDate.length === 10 ? 'UTC' : undefined
  });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

export function formatCampaignState(state: CampaignState): {
  label: string;
  badgeClass: string;
  dotClass: string;
} {
  switch (state) {
    case 'BRIEF_CREATED':
      return {
        label: 'Brief Created',
        badgeClass: 'bg-slate-100 text-slate-700 ring-slate-200',
        dotClass: 'bg-slate-400'
      };
    case 'RECOMMENDATIONS_READY':
      return {
        label: 'Recommendations Ready',
        badgeClass: 'bg-blue-50 text-blue-700 ring-blue-200',
        dotClass: 'bg-blue-500'
      };
    case 'PLAN_APPROVED':
      return {
        label: 'Plan Approved',
        badgeClass: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
        dotClass: 'bg-indigo-500'
      };
    case 'ASSETS_GENERATED':
      return {
        label: 'Assets In Review',
        badgeClass: 'bg-amber-50 text-amber-800 ring-amber-200',
        dotClass: 'bg-amber-500'
      };
    case 'READY_TO_LAUNCH':
      return {
        label: 'Ready to Launch',
        badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
        dotClass: 'bg-emerald-500'
      };
    case 'LAUNCHED':
      return {
        label: 'Launched',
        badgeClass: 'bg-emerald-600 text-white ring-emerald-700',
        dotClass: 'bg-white'
      };
  }
}

export function formatAssetStatus(status: AssetStatus): {
  label: string;
  badgeClass: string;
} {
  switch (status) {
    case 'DRAFT':
      return {
        label: 'Draft',
        badgeClass: 'bg-slate-100 text-slate-700 ring-slate-200'
      };
    case 'NEEDS_CHANGES':
      return {
        label: 'Needs Changes',
        badgeClass: 'bg-amber-50 text-amber-800 ring-amber-200'
      };
    case 'APPROVED':
      return {
        label: 'Approved',
        badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200'
      };
  }
}

export function formatAuditAction(action: string): string {
  return action
    .split('_')
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
}

export function futureDateInputValue(daysAhead = 30): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}
