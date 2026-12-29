import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FilePlus2, Megaphone, Search } from 'lucide-react';
import { api } from '../services/api';
import { ACADEMIC_PROGRAMS, Campaign } from '../types';
import { formatCurrency, formatDate } from '../utils/format';
import { CampaignStateBadge, EmptyState, GoalProgressBar, SkeletonBlock } from '../components/StatusUI';

export function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [programFilter, setProgramFilter] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .listCampaigns({
        search: search.trim() || undefined,
        state: stateFilter || undefined,
        program: programFilter || undefined
      })
      .then((res) => {
        if (active) setCampaigns(res.campaigns);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, stateFilter, programFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Campaigns</h1>
          <p className="text-sm text-slate-500">
            Manage event briefs, channel approvals, asset reviews, and launched campaigns.
          </p>
        </div>
        <Link to="/campaigns/new" className="btn-primary shrink-0">
          <FilePlus2 className="h-4 w-4" />
          <span>New Campaign</span>
        </Link>
      </div>

      {/* Filters */}
      <div className="card p-4 grid grid-cols-1 gap-3 md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, program, or audience…"
            aria-label="Search campaigns"
            className="input-field pl-9"
          />
        </div>
        <select
          aria-label="Filter by stage"
          className="input-field"
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
        >
          <option value="">All Stages</option>
          <option value="BRIEF_CREATED">Brief Created</option>
          <option value="RECOMMENDATIONS_READY">Recommendations Ready</option>
          <option value="PLAN_APPROVED">Plan Approved</option>
          <option value="ASSETS_GENERATED">Assets In Review</option>
          <option value="READY_TO_LAUNCH">Ready to Launch</option>
          <option value="LAUNCHED">Launched</option>
        </select>
        <select
          aria-label="Filter by program"
          className="input-field"
          value={programFilter}
          onChange={(e) => setProgramFilter(e.target.value)}
        >
          <option value="">All Programs</option>
          {ACADEMIC_PROGRAMS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <SkeletonBlock key={i} className="h-24" />
          ))}
        </div>
      ) : campaigns.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="h-6 w-6" />}
          title="No matching campaigns"
          description="Try clearing your search or filters, or create a new admissions event campaign."
          action={
            <Link to="/campaigns/new" className="btn-primary">
              Create Campaign
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {campaigns.map((c) => {
            const est = c.approvedPlan?.estimatedRegistrations ?? c.metrics?.estimatedRegistrations ?? 0;
            return (
              <Link
                key={c.id}
                to={`/campaigns/${c.id}`}
                className="card block p-5 transition hover:border-indigo-300 hover:shadow-elevated"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base font-bold text-slate-900 truncate">{c.brief.title}</h2>
                      <CampaignStateBadge state={c.state} />
                    </div>
                    <p className="text-xs text-slate-500">
                      {c.brief.program} • {c.brief.eventType} • {formatDate(c.brief.date)} at {c.brief.time} (
                      {c.brief.timeZone})
                    </p>
                    {c.assetSummary && c.assetSummary.total > 0 && (
                      <p className="text-[11px] font-medium text-slate-600">
                        Assets: {c.assetSummary.approved}/{c.assetSummary.total} approved
                        {c.assetSummary.needsChanges > 0 && (
                          <span className="ml-2 text-amber-700">
                            • {c.assetSummary.needsChanges} need changes
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6 shrink-0">
                    <div className="w-48">
                      <GoalProgressBar estimated={est} goal={c.brief.registrationGoal} />
                    </div>
                    <div className="text-left sm:text-right w-24">
                      <p className="text-[11px] text-slate-500">Budget</p>
                      <p className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatCurrency(c.approvedPlan?.totalBudget ?? c.brief.paidBudget)}
                      </p>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
