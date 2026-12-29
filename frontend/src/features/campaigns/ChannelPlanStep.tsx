import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  Save,
  Sparkles,
  Wand2
} from 'lucide-react';
import { Campaign, ChannelName } from '../../types';
import { CHANNEL_CPR_MAP } from '../../utils/compliance';
import { formatCurrency } from '../../utils/format';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { GoalProgressBar } from '../../components/StatusUI';

interface EditableChannelRow {
  channel: ChannelName;
  selected: boolean;
  budget: number;
  costPerRegistration: number;
  audience: string;
  reason: string;
  suggestedBudget: number;
}

interface ChannelPlanStepProps {
  campaign: Campaign;
  busy: boolean;
  onGenerateRecommendations: () => Promise<void>;
  onSavePlan: (
    selected: Array<{ channel: ChannelName; budget: number; audience: string; reason: string }>
  ) => Promise<void>;
  onApprovePlan: (
    selected: Array<{ channel: ChannelName; budget: number; audience: string; reason: string }>
  ) => Promise<void>;
  onGoToAssets: () => void;
}

export function ChannelPlanStep({
  campaign,
  busy,
  onGenerateRecommendations,
  onSavePlan,
  onApprovePlan,
  onGoToAssets
}: ChannelPlanStepProps) {
  const isLaunched = campaign.state === 'LAUNCHED';
  const isApprovedOrLater = ['PLAN_APPROVED', 'ASSETS_GENERATED', 'READY_TO_LAUNCH', 'LAUNCHED'].includes(
    campaign.state
  );

  const [rows, setRows] = useState<EditableChannelRow[]>([]);
  const [confirmApproveOpen, setConfirmApproveOpen] = useState(false);

  useEffect(() => {
    const selectedMap = new Map(
      (campaign.approvedPlan?.channels ?? campaign.selectedChannels).map((c) => [c.channel, c])
    );
    const hasRecs = campaign.recommendations.length > 0;
    if (!hasRecs) {
      setRows([]);
      return;
    }

    setRows(
      campaign.recommendations.map((rec) => {
        const saved = selectedMap.get(rec.channel);
        return {
          channel: rec.channel,
          selected: selectedMap.size > 0 ? Boolean(saved) : true,
          budget: saved ? saved.budget : rec.suggestedBudget,
          costPerRegistration: rec.costPerRegistration || CHANNEL_CPR_MAP[rec.channel],
          audience: saved?.audience || rec.audience,
          reason: saved?.reason || rec.reason,
          suggestedBudget: rec.suggestedBudget
        };
      })
    );
  }, [campaign]);

  const metrics = useMemo(() => {
    const selected = rows.filter((r) => r.selected);
    const totalBudget = Math.round(selected.reduce((s, r) => s + (Number(r.budget) || 0), 0) * 100) / 100;
    const remainingBudget = Math.round((campaign.brief.paidBudget - totalBudget) * 100) / 100;
    const estRegistrations = selected.reduce((s, r) => {
      const b = Number(r.budget);
      if (!Number.isFinite(b) || b <= 0) return s;
      return s + Math.floor(b / r.costPerRegistration);
    }, 0);
    const goalPct =
      campaign.brief.registrationGoal > 0
        ? Math.round((estRegistrations / campaign.brief.registrationGoal) * 100)
        : 0;
    const hasNegative = selected.some((r) => !Number.isFinite(r.budget) || r.budget <= 0);
    const overBudget = totalBudget > campaign.brief.paidBudget;
    const noneSelected = selected.length === 0;
    const belowGoal = estRegistrations < campaign.brief.registrationGoal;
    return {
      selected,
      totalBudget,
      remainingBudget,
      estRegistrations,
      goalPct,
      hasNegative,
      overBudget,
      noneSelected,
      belowGoal
    };
  }, [rows, campaign.brief.paidBudget, campaign.brief.registrationGoal]);

  const canApprove = !isLaunched && !metrics.noneSelected && !metrics.overBudget && !metrics.hasNegative;

  const chartData = rows
    .filter((r) => r.selected)
    .map((r) => ({
      name: r.channel.replace(' Ads', ''),
      Budget: Number(r.budget) || 0,
      Registrations: r.budget > 0 ? Math.floor(r.budget / r.costPerRegistration) : 0
    }));

  const payload = metrics.selected.map((r) => ({
    channel: r.channel,
    budget: Number(r.budget),
    audience: r.audience,
    reason: r.reason
  }));

  if (campaign.recommendations.length === 0) {
    return (
      <div className="card p-10 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
          <Wand2 className="h-6 w-6" />
        </div>
        <h3 className="text-lg font-semibold text-slate-900">Ready to Generate Recommendations</h3>
        <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-500">
          EDMO 360 will analyze your event brief for <strong>{campaign.brief.program}</strong> and propose 4–5
          paid channels that fit within your {formatCurrency(campaign.brief.paidBudget)} budget.
        </p>
        <button
          type="button"
          onClick={onGenerateRecommendations}
          disabled={busy || isLaunched}
          className="btn-primary mt-6"
        >
          <Sparkles className="h-4 w-4" />
          <span>{busy ? 'Generating…' : 'Generate Channel Recommendations'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {isLaunched && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <Lock className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>This campaign has been launched. The approved channel plan is read-only.</span>
        </div>
      )}

      {!isLaunched && isApprovedOrLater && (
        <div className="flex flex-col gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-sm text-indigo-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
            <span>
              <strong>Plan Approved (v{campaign.approvedPlan?.planVersion || 1}).</strong> Editing budgets or
              channels below will reset approval and invalidate dependent assets.
            </span>
          </div>
          <button type="button" onClick={onGoToAssets} className="btn-primary shrink-0 text-xs py-2">
            Go to Assets
          </button>
        </div>
      )}

      {/* Live Metrics Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs font-medium text-slate-500">Selected Budget</p>
          <p
            className={`mt-1 text-2xl font-bold tabular-nums ${
              metrics.overBudget ? 'text-rose-600' : 'text-slate-900'
            }`}
          >
            {formatCurrency(metrics.totalBudget)}
          </p>
          <p className="mt-1 text-xs text-slate-500">of {formatCurrency(campaign.brief.paidBudget)} cap</p>
        </div>

        <div className="card p-4">
          <p className="text-xs font-medium text-slate-500">Remaining Budget</p>
          <p
            className={`mt-1 text-2xl font-bold tabular-nums ${
              metrics.remainingBudget < 0 ? 'text-rose-600' : 'text-emerald-700'
            }`}
          >
            {formatCurrency(metrics.remainingBudget)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {metrics.remainingBudget < 0 ? 'Over brief budget!' : 'Unallocated USD'}
          </p>
        </div>

        <div className="card p-4">
          <p className="text-xs font-medium text-slate-500">Est. Registrations</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-indigo-700">
            {metrics.estRegistrations.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">Goal: {campaign.brief.registrationGoal.toLocaleString()}</p>
        </div>

        <div className="card p-4">
          <p className="text-xs font-medium text-slate-500">Goal Achievement</p>
          <p
            className={`mt-1 text-2xl font-bold tabular-nums ${
              metrics.goalPct >= 100 ? 'text-emerald-700' : 'text-amber-600'
            }`}
          >
            {metrics.goalPct}%
          </p>
          <div className="mt-2">
            <GoalProgressBar
              estimated={metrics.estRegistrations}
              goal={campaign.brief.registrationGoal}
              compact
            />
          </div>
        </div>
      </div>

      {/* Warnings / Blockers */}
      {metrics.overBudget && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <p>
            Selected budget ({formatCurrency(metrics.totalBudget)}) exceeds your brief’s paid budget (
            {formatCurrency(campaign.brief.paidBudget)}). Reduce channel budgets before approving.
          </p>
        </div>
      )}

      {metrics.noneSelected && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <p>Select at least one advertising channel to approve the campaign plan.</p>
        </div>
      )}

      {metrics.hasNegative && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <p>Every selected channel must have a positive budget greater than $0.</p>
        </div>
      )}

      {!metrics.overBudget && !metrics.noneSelected && !metrics.hasNegative && metrics.belowGoal && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>
            Projected registrations ({metrics.estRegistrations}) are below your goal (
            {campaign.brief.registrationGoal}). Consider shifting budget toward lower-CPR channels like
            Retargeting ($12) or Meta Ads ($15), or proceed if acceptable.
          </p>
        </div>
      )}

      {/* Channel Cards Table + Chart */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2 card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Recommended Channels</h3>
              <p className="text-xs text-slate-500">
                Toggle channels and edit USD budgets. Est. registrations = floor(budget ÷ CPR).
              </p>
            </div>
            {!isLaunched && (
              <button
                type="button"
                onClick={onGenerateRecommendations}
                disabled={busy}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                Reset Recs
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100">
            {rows.map((row, idx) => {
              const est = row.budget > 0 ? Math.floor(row.budget / row.costPerRegistration) : 0;
              return (
                <div
                  key={row.channel}
                  className={`p-4 sm:p-5 transition ${row.selected ? 'bg-white' : 'bg-slate-50/70 opacity-75'}`}
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <input
                        id={`channel-check-${idx}`}
                        type="checkbox"
                        checked={row.selected}
                        disabled={isLaunched}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, selected: e.target.checked } : item
                            )
                          )
                        }
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div className="min-w-0">
                        <label
                          htmlFor={`channel-check-${idx}`}
                          className="block text-sm font-semibold text-slate-900 cursor-pointer"
                        >
                          {row.channel}
                        </label>
                        <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">{row.reason}</p>
                        <p className="mt-1.5 text-[11px] text-slate-500">
                          <span className="font-medium text-slate-700">Audience:</span> {row.audience}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          Suggested: {formatCurrency(row.suggestedBudget)} • Fictional CPR: $
                          {row.costPerRegistration}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-end gap-4 pl-7 sm:pl-0 shrink-0">
                      <div className="w-28">
                        <label
                          htmlFor={`channel-budget-${idx}`}
                          className="mb-1 block text-[11px] font-medium text-slate-500"
                        >
                          Budget (USD)
                        </label>
                        <input
                          id={`channel-budget-${idx}`}
                          type="number"
                          min={0}
                          step={25}
                          disabled={isLaunched || !row.selected}
                          value={row.budget}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, budget: Number(e.target.value) } : item
                              )
                            )
                          }
                          className={`input-field py-1.5 text-right tabular-nums ${
                            row.selected && row.budget <= 0 ? 'border-rose-400' : ''
                          }`}
                        />
                      </div>
                      <div className="w-20 text-right pb-1.5">
                        <span className="block text-[11px] text-slate-500">Est. Reg.</span>
                        <span className="text-base font-bold text-slate-900 tabular-nums">
                          {row.selected ? est.toLocaleString() : '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Budget Allocation Chart */}
        <div className="card flex flex-col p-5">
          <h3 className="text-base font-semibold text-slate-900">Channel Budget Mix</h3>
          <p className="text-xs text-slate-500 mb-4">Selected USD allocation by advertising channel</p>
          <div className="h-64 w-full flex-1">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" tickFormatter={(v) => `$${v}`} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={90}
                    tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }}
                  />
                  <Tooltip
                    formatter={(val: number, name: string) =>
                      name === 'Budget' ? formatCurrency(val) : val
                    }
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px'
                    }}
                  />
                  <Bar dataKey="Budget" fill="#4F46E5" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                Select channels to visualize budget allocation
              </div>
            )}
          </div>
          <p className="mt-3 text-[11px] text-slate-400 border-t border-slate-100 pt-3">
            Note: Cost-per-registration figures are fictional demo planning assumptions.
          </p>
        </div>
      </div>

      {/* Action Footer */}
      {!isLaunched && (
        <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-slate-500">
            Totals and registration estimates are always recomputed and validated server-side upon save and
            approval.
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={busy || metrics.hasNegative}
              onClick={() => onSavePlan(payload)}
              className="btn-secondary"
            >
              <Save className="h-4 w-4" />
              <span>Save Budget Changes</span>
            </button>
            {!isApprovedOrLater && (
              <button
                type="button"
                disabled={busy || !canApprove}
                onClick={() => setConfirmApproveOpen(true)}
                className="btn-primary"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Approve Campaign Plan</span>
              </button>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmApproveOpen}
        title="Approve Campaign Plan?"
        description={`Confirm locking in ${metrics.selected.length} channel(s) totaling ${formatCurrency(
          metrics.totalBudget
        )} USD with ${metrics.estRegistrations.toLocaleString()} estimated registrations (${metrics.goalPct}% of goal).`}
        confirmLabel="Confirm & Approve Plan"
        loading={busy}
        onCancel={() => setConfirmApproveOpen(false)}
        onConfirm={async () => {
          await onApprovePlan(payload);
          setConfirmApproveOpen(false);
        }}
      >
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1.5">
          {metrics.selected.map((ch) => (
            <div key={ch.channel} className="flex justify-between">
              <span className="font-medium text-slate-700">{ch.channel}</span>
              <span className="tabular-nums text-slate-900">
                {formatCurrency(ch.budget)} ({Math.floor(ch.budget / ch.costPerRegistration)} est. reg.)
              </span>
            </div>
          ))}
        </div>
        {metrics.belowGoal && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            Heads up: Estimated registrations are below the target goal of{' '}
            {campaign.brief.registrationGoal.toLocaleString()}.
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}
