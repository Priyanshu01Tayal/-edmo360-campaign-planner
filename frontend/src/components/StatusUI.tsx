import React from 'react';
import { AssetStatus, CampaignState } from '../types';
import { formatAssetStatus, formatCampaignState } from '../utils/format';

export function CampaignStateBadge({ state }: { state: CampaignState }) {
  const meta = formatCampaignState(state);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function AssetStatusBadge({ status }: { status: AssetStatus }) {
  const meta = formatAssetStatus(status);
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${meta.badgeClass}`}
    >
      {meta.label}
    </span>
  );
}

export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-slate-200/70 ${className}`} aria-hidden="true" />;
}

export function EmptyState({
  icon,
  title,
  description,
  action
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function CharCounter({ value, max, label }: { value: string; max: number; label: string }) {
  const count = (value ?? '').trim().length;
  const over = count > max;
  const warn = !over && count >= Math.floor(max * 0.85);
  return (
    <span
      className={`text-xs font-medium tabular-nums ${
        over ? 'text-rose-600 font-semibold' : warn ? 'text-amber-600' : 'text-slate-500'
      }`}
      aria-label={`${label}: ${count} of ${max} characters`}
    >
      {count}/{max}
    </span>
  );
}

export function GoalProgressBar({
  estimated,
  goal,
  compact = false
}: {
  estimated: number;
  goal: number;
  compact?: boolean;
}) {
  const pct = goal > 0 ? Math.round((estimated / goal) * 100) : 0;
  const barWidth = Math.min(100, Math.max(0, pct));
  const met = pct >= 100;
  const close = pct >= 75 && pct < 100;
  const color = met ? 'bg-emerald-500' : close ? 'bg-indigo-600' : 'bg-amber-500';

  return (
    <div className="w-full">
      {!compact && (
        <div className="mb-1 flex items-center justify-between text-xs">
          <span className="font-medium text-slate-600">
            {estimated.toLocaleString()} / {goal.toLocaleString()} registrations
          </span>
          <span className={`font-semibold tabular-nums ${met ? 'text-emerald-700' : close ? 'text-indigo-700' : 'text-amber-700'}`}>
            {pct}%
          </span>
        </div>
      )}
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
        <div
          className={`h-full rounded-full transition-all duration-300 ${color}`}
          style={{ width: `${barWidth}%` }}
        />
      </div>
    </div>
  );
}
