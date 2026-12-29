import { Fragment, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { History, Search } from 'lucide-react';
import { api } from '../services/api';
import { AuditLog, Campaign } from '../types';
import { formatAuditAction, formatDateTime } from '../utils/format';
import { EmptyState, SkeletonBlock } from '../components/StatusUI';

const ACTION_OPTIONS = [
  'BRIEF_CREATED',
  'BRIEF_UPDATED',
  'RECOMMENDATIONS_GENERATED',
  'PLAN_UPDATED',
  'PLAN_INVALIDATED',
  'PLAN_APPROVED',
  'ASSETS_GENERATED',
  'ASSET_UPDATED',
  'ASSET_REGENERATED',
  'ASSET_APPROVED',
  'ASSET_REJECTED',
  'CAMPAIGN_LAUNCHED'
];

export function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [campaignFilter, setCampaignFilter] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    api.listCampaigns().then((res) => setCampaigns(res.campaigns)).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .listAuditLogs({
        search: search.trim() || undefined,
        action: actionFilter || undefined,
        campaignId: campaignFilter || undefined
      })
      .then((res) => {
        if (active) setLogs(res.logs);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, actionFilter, campaignFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Audit Logs</h1>
        <p className="mt-1 text-sm text-slate-500">
          Immutable, server-side chronological record of every planning, compliance, approval, and launch event.
        </p>
      </div>

      <div className="card p-4 grid grid-cols-1 gap-3 md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search actor email, summary, campaign…"
            aria-label="Search audit logs"
            className="input-field pl-9"
          />
        </div>
        <select
          aria-label="Filter by action"
          className="input-field"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
        >
          <option value="">All Actions</option>
          {ACTION_OPTIONS.map((a) => (
            <option key={a} value={a}>
              {formatAuditAction(a)}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by campaign"
          className="input-field"
          value={campaignFilter}
          onChange={(e) => setCampaignFilter(e.target.value)}
        >
          <option value="">All Campaigns</option>
          {campaigns.map((c) => (
            <option key={c.id} value={c.id}>
              {c.brief.title}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <SkeletonBlock className="h-72" />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={<History className="h-6 w-6" />}
          title="No audit records found"
          description="Try broadening your search or filters to inspect historical events."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Timestamp
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Action
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Actor
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Summary
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {logs.map((log) => {
                  const isExpanded = expandedId === log.id;
                  return (
                    <Fragment key={log.id}>
                      <tr className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-500 tabular-nums">
                          {formatDateTime(log.timestamp)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                            {formatAuditAction(log.action)}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <p className="text-xs font-medium text-slate-900">{log.userEmail}</p>
                          <p className="text-[10px] text-slate-400">{log.role}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 max-w-md">
                          <p>{typeof log.details?.summary === 'string' ? log.details.summary : '—'}</p>
                          {log.campaignId && (
                            <Link
                              to={`/campaigns/${log.campaignId}`}
                              className="mt-0.5 inline-block text-[11px] font-medium text-indigo-600 hover:underline"
                            >
                              View campaign →
                            </Link>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : log.id)}
                            className="text-xs font-semibold text-slate-600 hover:text-indigo-600"
                          >
                            {isExpanded ? 'Hide JSON' : 'Inspect'}
                          </button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr key={`${log.id}-detail`} className="bg-slate-50">
                          <td colSpan={5} className="px-5 py-3">
                            <pre className="max-h-56 overflow-auto rounded-lg border border-slate-200 bg-white p-3 text-[11px] text-slate-700">
                              {JSON.stringify(
                                {
                                  actorId: log.userId,
                                  campaignId: log.campaignId,
                                  assetId: log.assetId,
                                  details: log.details
                                },
                                null,
                                2
                              )}
                            </pre>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
