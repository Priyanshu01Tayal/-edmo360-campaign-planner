import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import {
  ArrowRight,
  DollarSign,
  FilePlus2,
  Megaphone,
  Rocket,
  Users
} from 'lucide-react';
import { api } from '../services/api';
import { Campaign } from '../types';
import { formatCurrency, formatDate } from '../utils/format';
import { CampaignStateBadge, EmptyState, GoalProgressBar, SkeletonBlock } from '../components/StatusUI';

const STAGE_COLORS: Record<string, string> = {
  BRIEF_CREATED: '#94A3B8',
  RECOMMENDATIONS_READY: '#3B82F6',
  PLAN_APPROVED: '#6366F1',
  ASSETS_GENERATED: '#F59E0B',
  READY_TO_LAUNCH: '#10B981',
  LAUNCHED: '#047857'
};

export function OverviewPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listCampaigns()
      .then((res) => setCampaigns(res.campaigns))
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, []);

  const stats = useMemo(() => {
    const totalBudget = campaigns.reduce(
      (s, c) => s + (c.approvedPlan?.totalBudget ?? c.brief.paidBudget),
      0
    );
    const estRegs = campaigns.reduce(
      (s, c) => s + (c.approvedPlan?.estimatedRegistrations ?? c.metrics?.estimatedRegistrations ?? 0),
      0
    );
    const launched = campaigns.filter((c) => c.state === 'LAUNCHED').length;
    return { total: campaigns.length, totalBudget, estRegs, launched };
  }, [campaigns]);

  const stageChart = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of campaigns) {
      counts.set(c.state, (counts.get(c.state) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([state, value]) => ({
      name: state.replace(/_/g, ' '),
      state,
      value
    }));
  }, [campaigns]);

  const channelChart = useMemo(() => {
    const map = new Map<string, { channel: string; Budget: number; Registrations: number }>();
    for (const c of campaigns) {
      const list = c.approvedPlan?.channels ?? c.selectedChannels;
      for (const ch of list) {
        const key = ch.channel.replace(' Ads', '');
        const existing = map.get(key) || { channel: key, Budget: 0, Registrations: 0 };
        existing.Budget += ch.budget;
        existing.Registrations += ch.estimatedRegistrations;
        map.set(key, existing);
      }
    }
    return Array.from(map.values());
  }, [campaigns]);

  if (loading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-9 w-64" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <SkeletonBlock key={i} className="h-28" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <SkeletonBlock className="h-72" />
          <SkeletonBlock className="h-72" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Campaign Overview</h1>
          <p className="text-sm text-slate-500">
            Connected University admissions events, paid budgets, and projected registrations.
          </p>
        </div>
        <Link to="/campaigns/new" className="btn-primary shrink-0">
          <FilePlus2 className="h-4 w-4" />
          <span>Create Campaign</span>
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Campaigns</span>
            <Megaphone className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">{stats.total}</p>
          <p className="mt-1 text-xs text-slate-500">Across all workflow stages</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Planned / Approved Spend</span>
            <DollarSign className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(stats.totalBudget)}
          </p>
          <p className="mt-1 text-xs text-slate-500">USD fictional demo budgets</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Est. Registrations</span>
            <Users className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-indigo-700 tabular-nums">
            {stats.estRegs.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">Projected from channel CPRs</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Launched (Simulated)</span>
            <Rocket className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-emerald-700 tabular-nums">{stats.launched}</p>
          <p className="mt-1 text-xs text-slate-500">All approvals verified</p>
        </div>
      </div>

      {/* Charts */}
      {campaigns.length > 0 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <div className="card p-5 lg:col-span-3">
            <h2 className="text-base font-semibold text-slate-900">Channel Budget Allocation</h2>
            <p className="mb-4 text-xs text-slate-500">Combined USD spend across active &amp; launched campaigns</p>
            <div className="h-64">
              {channelChart.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={channelChart} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="channel" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis tickFormatter={(v) => `$${v}`} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip
                      formatter={(val: number, name: string) =>
                        name === 'Budget' ? formatCurrency(val) : val
                      }
                      contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                    />
                    <Bar dataKey="Budget" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  No channel budgets allocated yet
                </div>
              )}
            </div>
          </div>

          <div className="card p-5 lg:col-span-2">
            <h2 className="text-base font-semibold text-slate-900">Campaigns by Stage</h2>
            <p className="mb-4 text-xs text-slate-500">State machine pipeline distribution</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stageChart}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {stageChart.map((entry) => (
                      <Cell key={entry.state} fill={STAGE_COLORS[entry.state] || '#64748B'} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Recent Campaigns Table */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Recent Campaigns</h2>
          <Link to="/campaigns" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1">
            <span>View all</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {campaigns.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Megaphone className="h-6 w-6" />}
              title="No campaigns yet"
              description="Create your first Connected University event brief to generate recommendations and marketing assets."
              action={
                <Link to="/campaigns/new" className="btn-primary">
                  Create Campaign
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Campaign
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Status
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Goal Progress
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Budget
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {campaigns.slice(0, 6).map((c) => {
                  const est = c.approvedPlan?.estimatedRegistrations ?? c.metrics?.estimatedRegistrations ?? 0;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{c.brief.title}</p>
                        <p className="text-xs text-slate-500">
                          {c.brief.program} • {c.brief.eventType} • {formatDate(c.brief.date)}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <CampaignStateBadge state={c.state} />
                      </td>
                      <td className="px-5 py-3.5 w-52">
                        <GoalProgressBar estimated={est} goal={c.brief.registrationGoal} />
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums font-medium text-slate-900">
                        {formatCurrency(c.approvedPlan?.totalBudget ?? c.brief.paidBudget)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <Link
                          to={`/campaigns/${c.id}`}
                          className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                        >
                          Open →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
