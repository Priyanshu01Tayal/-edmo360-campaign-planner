import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileCheck2,
  Rocket,
  ShieldCheck,
  XCircle
} from 'lucide-react';
import { Asset, Campaign } from '../../types';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { ConfirmDialog } from '../../components/ConfirmDialog';

interface LaunchStepProps {
  campaign: Campaign;
  assets: Asset[];
  busy: boolean;
  onLaunch: () => Promise<void>;
  onGoToAssets: () => void;
}

export function LaunchStep({ campaign, assets, busy, onLaunch, onGoToAssets }: LaunchStepProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  const isLaunched = campaign.state === 'LAUNCHED' && campaign.launchInfo;
  const approvedAssets = assets.filter((a) => a.status === 'APPROVED');
  const allApproved =
    assets.length > 0 &&
    approvedAssets.length === assets.length &&
    campaign.state === 'READY_TO_LAUNCH';

  if (isLaunched && campaign.launchInfo) {
    const info = campaign.launchInfo;
    return (
      <div className="space-y-6">
        <div className="card overflow-hidden border-emerald-200">
          <div className="bg-emerald-600 px-6 py-6 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/20">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-xl font-bold">Campaign Launched (Simulated)</h3>
                <p className="text-sm text-emerald-100">
                  Launched by {info.launchedByEmail} on {formatDateTime(info.launchedAt)}
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-6">
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <strong>Simulation Notice:</strong> {info.simulationNote}
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-100">
                <p className="text-xs text-slate-500">Total Approved Budget</p>
                <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                  {formatCurrency(info.totalBudget)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-100">
                <p className="text-xs text-slate-500">Est. Registrations</p>
                <p className="mt-1 text-xl font-bold text-indigo-700 tabular-nums">
                  {info.estimatedRegistrations.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-100">
                <p className="text-xs text-slate-500">Landing Page</p>
                <p className="mt-1 text-sm font-bold text-emerald-700">Active (Simulated)</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-100">
                <p className="text-xs text-slate-500">Registration Form</p>
                <p className="mt-1 text-sm font-bold text-emerald-700">Active (Simulated)</p>
              </div>
            </div>

            <div>
              <h4 className="mb-3 text-sm font-semibold text-slate-900">
                Launched Channels &amp; Reference IDs
              </h4>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Channel
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Reference ID
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Budget (USD)
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Est. Registrations
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {info.channels.map((ch) => (
                      <tr key={ch.channel}>
                        <td className="px-4 py-3 font-medium text-slate-900">{ch.channel}</td>
                        <td className="px-4 py-3 font-mono text-xs text-indigo-700">{ch.referenceId}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-900">
                          {formatCurrency(ch.budget)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                          {ch.estimatedRegistrations.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="card p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Pre-Launch Readiness Checklist</h3>
            <p className="mt-1 text-sm text-slate-500">
              All required assets must be approved and pass server-side compliance validation before launching.
            </p>
          </div>
          <button
            type="button"
            disabled={!allApproved || busy}
            onClick={() => setConfirmOpen(true)}
            className="btn-success shrink-0"
          >
            <Rocket className="h-4 w-4" />
            <span>Launch Campaign</span>
          </button>
        </div>

        <div className="mt-6 space-y-2.5">
          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex items-center gap-2.5 text-sm">
              {campaign.approvedPlan ? (
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
              ) : (
                <Clock className="h-5 w-5 text-amber-500" />
              )}
              <span className="font-medium text-slate-900">Approved Channel Plan</span>
            </div>
            <span className="text-xs font-semibold text-slate-700">
              {campaign.approvedPlan
                ? `${campaign.approvedPlan.channels.length} channels • ${formatCurrency(
                    campaign.approvedPlan.totalBudget
                  )}`
                : 'Pending'}
            </span>
          </div>

          {assets.map((asset) => (
            <div
              key={asset.id}
              className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3"
            >
              <div className="flex items-center gap-2.5 text-sm">
                {asset.status === 'APPROVED' ? (
                  <FileCheck2 className="h-5 w-5 text-emerald-600" />
                ) : (
                  <XCircle className="h-5 w-5 text-amber-500" />
                )}
                <span className="font-medium text-slate-900">{asset.title}</span>
              </div>
              <span
                className={`text-xs font-semibold ${
                  asset.status === 'APPROVED' ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {asset.status === 'APPROVED' ? `Approved (rev ${asset.approvedRevision})` : asset.status}
              </span>
            </div>
          ))}
        </div>

        {!allApproved && (
          <div className="mt-5 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <span>
              {approvedAssets.length} of {assets.length} required assets approved. Review remaining items to
              unlock launch.
            </span>
            <button type="button" onClick={onGoToAssets} className="font-semibold underline ml-3 shrink-0">
              Review Assets
            </button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Confirm Simulated Campaign Launch"
        description="You are about to perform a simulated launch for Connected University. No real ad accounts are connected and no real money will be spent."
        confirmLabel="Confirm & Launch Campaign"
        variant="success"
        loading={busy}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={async () => {
          await onLaunch();
          setConfirmOpen(false);
        }}
      >
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs space-y-2">
          <div className="flex justify-between">
            <span className="text-slate-500">Event Title</span>
            <span className="font-semibold text-slate-900 text-right">{campaign.brief.title}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Selected Channels</span>
            <span className="font-medium text-slate-900 text-right">
              {campaign.approvedPlan?.channels.map((c) => c.channel).join(', ')}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Total Approved Budget</span>
            <span className="font-semibold text-slate-900 tabular-nums">
              {formatCurrency(campaign.approvedPlan?.totalBudget ?? 0)} USD
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Estimated Registrations</span>
            <span className="font-semibold text-indigo-700 tabular-nums">
              {(campaign.approvedPlan?.estimatedRegistrations ?? 0).toLocaleString()}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Asset Approval Summary</span>
            <span className="font-semibold text-emerald-700">
              {approvedAssets.length}/{assets.length} Approved
            </span>
          </div>
        </div>
      </ConfirmDialog>
    </div>
  );
}
