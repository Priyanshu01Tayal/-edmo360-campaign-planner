import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, History, Lock } from 'lucide-react';
import { api } from '../services/api';
import { Asset, AssetContent, AuditLog, Campaign, ChannelName, EventBrief } from '../types';
import { useToast } from '../context/ToastContext';
import { formatAuditAction, formatCurrency, formatDate, formatDateTime } from '../utils/format';
import { CampaignStateBadge, SkeletonBlock } from '../components/StatusUI';
import { CampaignStepper, WorkspaceTab } from '../components/CampaignStepper';
import { EventBriefForm } from '../features/campaigns/EventBriefForm';
import { ChannelPlanStep } from '../features/campaigns/ChannelPlanStep';
import { AssetReviewStep } from '../features/campaigns/AssetReviewStep';
import { LaunchStep } from '../features/campaigns/LaunchStep';

function defaultTabForState(state: Campaign['state']): WorkspaceTab {
  if (state === 'BRIEF_CREATED' || state === 'RECOMMENDATIONS_READY') return 'plan';
  if (state === 'PLAN_APPROVED' || state === 'ASSETS_GENERATED') return 'assets';
  return 'launch';
}

export function CampaignWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useToast();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('plan');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadWorkspace = useCallback(
    async (setDefaultTab = false) => {
      if (!id) return;
      try {
        const [data, auditData] = await Promise.all([api.getCampaign(id), api.getCampaignAudit(id)]);
        setCampaign(data.campaign);
        setAssets(data.assets);
        setAuditLogs(auditData.logs);
        setError(null);
        if (setDefaultTab) setActiveTab(defaultTabForState(data.campaign.state));
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    setLoading(true);
    loadWorkspace(true);
  }, [loadWorkspace]);

  const runAction = async (fn: () => Promise<void>, successTitle?: string, nextTab?: WorkspaceTab) => {
    setBusy(true);
    try {
      await fn();
      await loadWorkspace(false);
      if (nextTab) setActiveTab(nextTab);
      if (successTitle) showToast({ type: 'success', title: successTitle });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Action blocked',
        message: (err as Error).message
      });
      // Refresh state to stay aligned with server-side validation errors or concurrency updates
      await loadWorkspace(false);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <SkeletonBlock className="h-10 w-80" />
        <SkeletonBlock className="h-20" />
        <SkeletonBlock className="h-96" />
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="card p-8 text-center space-y-4">
        <p className="text-base font-semibold text-rose-700">{error || 'Campaign not found.'}</p>
        <Link to="/campaigns" className="btn-secondary">
          Back to Campaigns
        </Link>
      </div>
    );
  }

  const isLaunched = campaign.state === 'LAUNCHED';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5 min-w-0">
          <Link
            to="/campaigns"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-indigo-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>All Campaigns</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{campaign.brief.title}</h1>
            <CampaignStateBadge state={campaign.state} />
            {isLaunched && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                <Lock className="h-3 w-3" /> Read-only
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">
            {campaign.brief.program} • {campaign.brief.eventType} • {formatDate(campaign.brief.date)} at{' '}
            {campaign.brief.time} ({campaign.brief.timeZone}) • Cap: {formatCurrency(campaign.brief.paidBudget)}{' '}
            • Goal: {campaign.brief.registrationGoal} registrations • Version {campaign.version}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('audit')}
          className={`btn-secondary shrink-0 text-xs py-2 ${
            activeTab === 'audit' ? 'border-indigo-400 bg-indigo-50 text-indigo-700' : ''
          }`}
        >
          <History className="h-4 w-4" />
          <span>Audit Trail ({auditLogs.length})</span>
        </button>
      </div>

      {/* Stepper */}
      <CampaignStepper state={campaign.state} activeTab={activeTab} onSelectTab={setActiveTab} />

      {/* Active Step Content */}
      {activeTab === 'brief' && (
        <div className="card p-6">
          <h2 className="mb-1 text-lg font-semibold text-slate-900">Event Brief</h2>
          <p className="mb-5 text-xs text-slate-500">
            Saved in MongoDB. Updating a brief resets downstream recommendations and approvals.
          </p>
          <EventBriefForm
            initialBrief={campaign.brief}
            readOnly={isLaunched}
            loading={busy}
            submitLabel="Update Brief & Reset Workflow"
            warningBanner={
              !isLaunched && campaign.state !== 'BRIEF_CREATED'
                ? 'Saving edits to this brief will clear existing recommendations, plan approvals, and generated assets.'
                : undefined
            }
            onSubmit={async (brief: EventBrief) => {
              await runAction(
                async () => {
                  await api.updateBrief(campaign.id, brief);
                },
                'Event brief updated — generate fresh recommendations.',
                'plan'
              );
            }}
          />
        </div>
      )}

      {activeTab === 'plan' && (
        <ChannelPlanStep
          campaign={campaign}
          busy={busy}
          onGenerateRecommendations={() =>
            runAction(async () => {
              await api.generateRecommendations(campaign.id);
            }, 'Channel recommendations generated')
          }
          onSavePlan={(selected: Array<{ channel: ChannelName; budget: number; audience: string; reason: string }>) =>
            runAction(async () => {
              await api.updatePlan(campaign.id, selected, campaign.version);
            }, 'Campaign plan updated')
          }
          onApprovePlan={(selected: Array<{ channel: ChannelName; budget: number; audience: string; reason: string }>) =>
            runAction(
              async () => {
                await api.approvePlan(campaign.id, selected, campaign.version);
              },
              'Campaign plan approved',
              'assets'
            )
          }
          onGoToAssets={() => setActiveTab('assets')}
        />
      )}

      {activeTab === 'assets' && (
        <AssetReviewStep
          campaign={campaign}
          assets={assets}
          busy={busy}
          onGenerateAssets={() =>
            runAction(async () => {
              await api.generateAssets(campaign.id);
            }, 'Marketing assets generated')
          }
          onSaveAsset={(assetId: string, content: AssetContent, expectedRevision: number) =>
            runAction(async () => {
              await api.updateAsset(assetId, content, expectedRevision);
            }, 'Asset saved as Draft')
          }
          onRegenerateAsset={(assetId: string) =>
            runAction(async () => {
              await api.regenerateAsset(assetId);
            }, 'Asset regenerated as Draft')
          }
          onApproveAsset={(assetId: string, expectedRevision: number) =>
            runAction(async () => {
              await api.approveAsset(assetId, expectedRevision);
            }, 'Asset approved')
          }
          onRejectAsset={(assetId: string, reason: string, expectedRevision: number) =>
            runAction(async () => {
              await api.rejectAsset(assetId, reason, expectedRevision);
            }, 'Changes requested')
          }
          onGoToLaunch={() => setActiveTab('launch')}
        />
      )}

      {activeTab === 'launch' && (
        <LaunchStep
          campaign={campaign}
          assets={assets}
          busy={busy}
          onLaunch={() =>
            runAction(async () => {
              await api.launchCampaign(campaign.id, campaign.version);
            }, 'Campaign launched (simulated)')
          }
          onGoToAssets={() => setActiveTab('assets')}
        />
      )}

      {activeTab === 'audit' && (
        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Campaign Audit History</h2>
            <p className="text-xs text-slate-500">
              Immutable, server-recorded trail of every action on this campaign.
            </p>
          </div>
          {auditLogs.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No audit entries yet.</p>
          ) : (
            <ol className="divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <li key={log.id} className="p-4 sm:px-5 hover:bg-slate-50/70">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <span className="inline-flex items-center gap-2">
                      <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                        {formatAuditAction(log.action)}
                      </span>
                      <span className="text-xs text-slate-500">
                        by <strong className="text-slate-700">{log.userEmail}</strong> ({log.role})
                      </span>
                    </span>
                    <span className="text-xs text-slate-400 tabular-nums">
                      {formatDateTime(log.timestamp)}
                    </span>
                  </div>
                  {typeof log.details?.summary === 'string' && (
                    <p className="mt-1.5 text-sm text-slate-700">{log.details.summary}</p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
