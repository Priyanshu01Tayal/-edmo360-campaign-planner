import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  FileText,
  Globe,
  Lock,
  Megaphone,
  RefreshCw,
  Save,
  ShieldAlert,
  Sparkles,
  X,
  XCircle
} from 'lucide-react';
import {
  AdCopyContent,
  Asset,
  AssetContent,
  Campaign,
  LandingPageContent,
  RegistrationFormContent
} from '../../types';
import { CLIENT_CHANNEL_LIMITS, detectProhibitedClaimClient } from '../../utils/compliance';
import { AssetStatusBadge, CharCounter } from '../../components/StatusUI';
import { ConfirmDialog } from '../../components/ConfirmDialog';

interface AssetReviewStepProps {
  campaign: Campaign;
  assets: Asset[];
  busy: boolean;
  onGenerateAssets: () => Promise<void>;
  onSaveAsset: (assetId: string, content: AssetContent, expectedRevision: number) => Promise<void>;
  onRegenerateAsset: (assetId: string) => Promise<void>;
  onApproveAsset: (assetId: string, expectedRevision: number) => Promise<void>;
  onRejectAsset: (assetId: string, reason: string, expectedRevision: number) => Promise<void>;
  onGoToLaunch: () => void;
}

export function AssetReviewStep({
  campaign,
  assets,
  busy,
  onGenerateAssets,
  onSaveAsset,
  onRegenerateAsset,
  onApproveAsset,
  onRejectAsset,
  onGoToLaunch
}: AssetReviewStepProps) {
  const isLaunched = campaign.state === 'LAUNCHED';
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<AssetContent | null>(null);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    if (assets.length > 0 && (!selectedId || !assets.some((a) => a.id === selectedId))) {
      setSelectedId(assets[0].id);
      setEditing(false);
      setDraft(null);
    }
  }, [assets, selectedId]);

  const activeAsset = assets.find((a) => a.id === selectedId) ?? null;

  useEffect(() => {
    setEditing(false);
    setDraft(activeAsset ? structuredClone(activeAsset.content) : null);
  }, [activeAsset?.id, activeAsset?.revision]); // eslint-disable-line react-hooks/exhaustive-deps

  if (assets.length === 0) {
    const canGenerate = campaign.state === 'PLAN_APPROVED';
    return (
      <div className="card p-10 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
          <Sparkles className="h-6 w-6" />
        </div>
        <h3 className="text-lg font-semibold text-slate-900">
          {canGenerate ? 'Generate Campaign Assets' : 'Plan Approval Required'}
        </h3>
        <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-500">
          {canGenerate
            ? `Your plan is approved with ${campaign.approvedPlan?.channels.length ?? 0} channel(s). Generate channel-specific ad copy, a Connected University landing page, and a compliant registration form.`
            : 'Approve the campaign plan in Step 2 before generating marketing assets.'}
        </p>
        {canGenerate && (
          <button type="button" onClick={onGenerateAssets} disabled={busy} className="btn-primary mt-6">
            <Sparkles className="h-4 w-4" />
            <span>{busy ? 'Generating Assets…' : 'Generate All Assets'}</span>
          </button>
        )}
      </div>
    );
  }

  const approvedCount = assets.filter((a) => a.status === 'APPROVED').length;
  const allApproved = approvedCount === assets.length && assets.length > 0;

  const iconForAsset = (a: Asset) => {
    if (a.type === 'LANDING_PAGE') return <Globe className="h-4 w-4 shrink-0" />;
    if (a.type === 'REGISTRATION_FORM') return <FileText className="h-4 w-4 shrink-0" />;
    return <Megaphone className="h-4 w-4 shrink-0" />;
  };

  return (
    <div className="space-y-5">
      {isLaunched && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <Lock className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>Campaign is launched. All assets are locked in read-only mode.</span>
        </div>
      )}

      {allApproved && !isLaunched && (
        <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
            <span>
              <strong>All {assets.length} required assets are approved!</strong> Your campaign is ready to
              launch.
            </span>
          </div>
          <button type="button" onClick={onGoToLaunch} className="btn-success text-xs py-2 shrink-0">
            Proceed to Launch
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Asset List Sidebar */}
        <div className="lg:col-span-4 space-y-2">
          <div className="flex items-center justify-between px-1 mb-2">
            <h3 className="text-sm font-semibold text-slate-800">
              Assets ({approvedCount}/{assets.length} Approved)
            </h3>
            <span className="text-[11px] font-medium text-slate-500">
              Generator: {assets[0]?.generatedBy}
            </span>
          </div>
          {assets.map((asset) => {
            const isSelected = asset.id === activeAsset?.id;
            const hasErrors = asset.validationErrors.length > 0;
            return (
              <button
                key={asset.id}
                type="button"
                onClick={() => setSelectedId(asset.id)}
                className={`w-full rounded-xl border p-3.5 text-left transition ${
                  isSelected
                    ? 'border-indigo-400 bg-indigo-50/70 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={isSelected ? 'text-indigo-600' : 'text-slate-500'}>
                      {iconForAsset(asset)}
                    </span>
                    <span className="truncate text-sm font-semibold text-slate-900">{asset.title}</span>
                  </div>
                  <AssetStatusBadge status={asset.status} />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Revision {asset.revision}</span>
                  {hasErrors && (
                    <span className="inline-flex items-center gap-1 font-semibold text-rose-600">
                      <ShieldAlert className="h-3 w-3" />
                      {asset.validationErrors.length} issue{asset.validationErrors.length > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Asset Editor & Preview */}
        <div className="lg:col-span-8">
          {activeAsset && draft && (
            <div className="card overflow-hidden">
              {/* Header */}
              <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3 className="text-base font-semibold text-slate-900">{activeAsset.title}</h3>
                    <AssetStatusBadge status={activeAsset.status} />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Revision {activeAsset.revision}
                    {activeAsset.approvedByEmail && activeAsset.status === 'APPROVED' && (
                      <> • Approved by {activeAsset.approvedByEmail}</>
                    )}
                  </p>
                </div>

                {!isLaunched && (
                  <div className="flex flex-wrap items-center gap-2">
                    {!editing ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setEditing(true)}
                          className="btn-secondary px-3 py-1.5 text-xs"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onRegenerateAsset(activeAsset.id)}
                          className="btn-secondary px-3 py-1.5 text-xs"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Regenerate</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setEditing(false);
                            setDraft(structuredClone(activeAsset.content));
                          }}
                          className="btn-secondary px-3 py-1.5 text-xs"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Cancel</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            await onSaveAsset(activeAsset.id, draft, activeAsset.revision);
                            setEditing(false);
                          }}
                          className="btn-primary px-3 py-1.5 text-xs"
                        >
                          <Save className="h-3.5 w-3.5" />
                          <span>Save Draft</span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Validation & Rejection Banners */}
              <div className="px-5 pt-4 space-y-3">
                {activeAsset.rejectionReason && activeAsset.status === 'NEEDS_CHANGES' && (
                  <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div>
                      <p className="font-semibold">Changes Requested</p>
                      <p className="mt-0.5">{activeAsset.rejectionReason}</p>
                    </div>
                  </div>
                )}

                {activeAsset.validationErrors.length > 0 && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 space-y-1.5">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <ShieldAlert className="h-4 w-4 text-rose-600" />
                      <span>Server Compliance &amp; Validation Issues ({activeAsset.validationErrors.length})</span>
                    </p>
                    <ul className="list-disc space-y-1 pl-5">
                      {activeAsset.validationErrors.map((err, i) => (
                        <li key={`${err.code}-${i}`}>
                          <span className="font-medium">{err.field}:</span> {err.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Content Body */}
              <div className="p-5">
                {draft.kind === 'AD_COPY' && (
                  <AdCopyEditorAndPreview
                    content={draft}
                    editing={editing}
                    onChange={(next) => setDraft(next)}
                  />
                )}
                {draft.kind === 'LANDING_PAGE' && (
                  <LandingPageEditorAndPreview
                    content={draft}
                    editing={editing}
                    onChange={(next) => setDraft(next)}
                  />
                )}
                {draft.kind === 'REGISTRATION_FORM' && (
                  <RegistrationFormEditorAndPreview
                    content={draft}
                    editing={editing}
                    onChange={(next) => setDraft(next)}
                  />
                )}
              </div>

              {/* Approval Controls */}
              {!isLaunched && !editing && (
                <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-[11px] text-slate-500">
                    Rule-based demo compliance checks run on every approval. Not legal advice.
                  </p>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setRejectReason('');
                        setRejectModalOpen(true);
                      }}
                      className="btn-secondary px-3 py-2 text-xs text-amber-800 border-amber-300 hover:bg-amber-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Request Changes</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy || activeAsset.status === 'APPROVED'}
                      onClick={() => onApproveAsset(activeAsset.id, activeAsset.revision)}
                      className="btn-success px-3.5 py-2 text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{activeAsset.status === 'APPROVED' ? 'Approved' : 'Approve Asset'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Reject / Request Changes Dialog */}
      <ConfirmDialog
        open={rejectModalOpen}
        title={`Request Changes — ${activeAsset?.title || 'Asset'}`}
        description="Explain what needs to be revised. Status will change to Needs Changes and fresh approval will be required."
        confirmLabel="Submit Change Request"
        variant="danger"
        loading={busy}
        onCancel={() => setRejectModalOpen(false)}
        onConfirm={async () => {
          if (!activeAsset || rejectReason.trim().length < 3) return;
          await onRejectAsset(activeAsset.id, rejectReason.trim(), activeAsset.revision);
          setRejectModalOpen(false);
        }}
      >
        <div>
          <label htmlFor="reject-reason-input" className="label-text">
            Feedback / Reason <span className="text-rose-500">*</span>
          </label>
          <textarea
            id="reject-reason-input"
            rows={3}
            className="input-field"
            placeholder="e.g., Shorten headline and emphasize the faculty Q&A."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}

function ProhibitedHint({ value }: { value?: string }) {
  const match = detectProhibitedClaimClient(value);
  if (!match) return null;
  return (
    <p className="mt-1 flex items-center gap-1 text-xs font-medium text-rose-600">
      <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
      <span>Prohibited claim detected: “{match}”</span>
    </p>
  );
}

function AdCopyEditorAndPreview({
  content,
  editing,
  onChange
}: {
  content: AdCopyContent;
  editing: boolean;
  onChange: (next: AdCopyContent) => void;
}) {
  const limits = CLIENT_CHANNEL_LIMITS[content.channel];

  if (!editing) {
    return (
      <div className="space-y-4">
        {/* Visual Ad Card Preview */}
        <div className="rounded-xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
              {content.channel} Preview
            </span>
            <span className="text-[11px] text-slate-400">Sponsored • connected.example.edu</span>
          </div>

          {limits.leadField && content[limits.leadField] && (
            <p className="mb-3 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
              {content[limits.leadField]}
            </p>
          )}

          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h4 className="text-base font-bold text-slate-900">{content.headline}</h4>
            <p className="mt-1 text-sm text-slate-600">{content.description}</p>
            <div className="mt-3">
              <span className="inline-flex items-center rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white">
                {content.callToAction}
              </span>
            </div>
          </div>
        </div>

        {/* Character count table */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 border border-slate-100">
            <span className="text-slate-600">Headline</span>
            <CharCounter value={content.headline} max={limits.headline} label="Headline" />
          </div>
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 border border-slate-100">
            <span className="text-slate-600">Description</span>
            <CharCounter value={content.description} max={limits.description} label="Description" />
          </div>
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 border border-slate-100">
            <span className="text-slate-600">CTA</span>
            <CharCounter value={content.callToAction} max={limits.callToAction} label="Call to Action" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {limits.leadField && limits.leadFieldLabel && limits[limits.leadField] && (
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-sm font-medium text-slate-700">{limits.leadFieldLabel}</label>
            <CharCounter
              value={content[limits.leadField] || ''}
              max={limits[limits.leadField] as number}
              label={limits.leadFieldLabel}
            />
          </div>
          <textarea
            rows={3}
            className="input-field"
            value={content[limits.leadField] || ''}
            onChange={(e) => onChange({ ...content, [limits.leadField!]: e.target.value })}
          />
          <ProhibitedHint value={content[limits.leadField]} />
        </div>
      )}

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label className="text-sm font-medium text-slate-700">Headline</label>
          <CharCounter value={content.headline} max={limits.headline} label="Headline" />
        </div>
        <input
          type="text"
          className={`input-field ${
            content.headline.trim().length > limits.headline ? 'border-rose-400' : ''
          }`}
          value={content.headline}
          onChange={(e) => onChange({ ...content, headline: e.target.value })}
        />
        <ProhibitedHint value={content.headline} />
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label className="text-sm font-medium text-slate-700">Description</label>
          <CharCounter value={content.description} max={limits.description} label="Description" />
        </div>
        <textarea
          rows={2}
          className={`input-field ${
            content.description.trim().length > limits.description ? 'border-rose-400' : ''
          }`}
          value={content.description}
          onChange={(e) => onChange({ ...content, description: e.target.value })}
        />
        <ProhibitedHint value={content.description} />
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label className="text-sm font-medium text-slate-700">Call to Action</label>
          <CharCounter value={content.callToAction} max={limits.callToAction} label="Call to Action" />
        </div>
        <input
          type="text"
          className="input-field"
          value={content.callToAction}
          onChange={(e) => onChange({ ...content, callToAction: e.target.value })}
        />
        <ProhibitedHint value={content.callToAction} />
      </div>
    </div>
  );
}

function LandingPageEditorAndPreview({
  content,
  editing,
  onChange
}: {
  content: LandingPageContent;
  editing: boolean;
  onChange: (next: LandingPageContent) => void;
}) {
  if (!editing) {
    return (
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-navy-900 px-6 py-8 text-white">
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-300">
            {content.universityName}
          </p>
          <h4 className="mt-2 text-2xl font-bold tracking-tight">{content.headline}</h4>
          <p className="mt-2 max-w-2xl text-sm text-slate-300 leading-relaxed">{content.subheadline}</p>
          <div className="mt-4 inline-flex items-center rounded-full bg-navy-800 px-3.5 py-1.5 text-xs font-medium text-indigo-200">
            {content.dateTimeLabel}
          </div>
          <div className="mt-5">
            <span className="inline-flex items-center rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white">
              {content.ctaText}
            </span>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-400">About This Event</h5>
            <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">{content.eventDescription}</p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-lg bg-slate-50 p-4 border border-slate-100">
              <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Program Overview
              </h5>
              <p className="mt-1.5 text-xs text-slate-700 leading-relaxed">{content.programSummary}</p>
            </div>
            <div className="rounded-lg bg-indigo-50/60 p-4 border border-indigo-100">
              <h5 className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                Event Highlights
              </h5>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                {content.highlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <p className="border-t border-slate-100 pt-3 text-[11px] text-slate-400">{content.disclaimer}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="label-text">Headline</label>
        <input
          type="text"
          className="input-field"
          value={content.headline}
          onChange={(e) => onChange({ ...content, headline: e.target.value })}
        />
        <ProhibitedHint value={content.headline} />
      </div>
      <div>
        <label className="label-text">Subheadline</label>
        <textarea
          rows={2}
          className="input-field"
          value={content.subheadline}
          onChange={(e) => onChange({ ...content, subheadline: e.target.value })}
        />
        <ProhibitedHint value={content.subheadline} />
      </div>
      <div>
        <label className="label-text">Event Description</label>
        <textarea
          rows={4}
          className="input-field"
          value={content.eventDescription}
          onChange={(e) => onChange({ ...content, eventDescription: e.target.value })}
        />
        <ProhibitedHint value={content.eventDescription} />
      </div>
      <div>
        <label className="label-text">Program Summary</label>
        <textarea
          rows={2}
          className="input-field"
          value={content.programSummary}
          onChange={(e) => onChange({ ...content, programSummary: e.target.value })}
        />
        <ProhibitedHint value={content.programSummary} />
      </div>
      <div>
        <label className="label-text">Event Highlights (one per line)</label>
        <textarea
          rows={4}
          className="input-field"
          value={content.highlights.join('\n')}
          onChange={(e) => onChange({ ...content, highlights: e.target.value.split('\n') })}
        />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="label-text">Date &amp; Time Label</label>
          <input
            type="text"
            className="input-field"
            value={content.dateTimeLabel}
            onChange={(e) => onChange({ ...content, dateTimeLabel: e.target.value })}
          />
        </div>
        <div>
          <label className="label-text">CTA Button Text</label>
          <input
            type="text"
            className="input-field"
            value={content.ctaText}
            onChange={(e) => onChange({ ...content, ctaText: e.target.value })}
          />
          <ProhibitedHint value={content.ctaText} />
        </div>
      </div>
    </div>
  );
}

function RegistrationFormEditorAndPreview({
  content,
  editing,
  onChange
}: {
  content: RegistrationFormContent;
  editing: boolean;
  onChange: (next: RegistrationFormContent) => void;
}) {
  if (!editing) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
          Connected University • Form Preview
        </p>
        <h4 className="mt-1 text-lg font-bold text-slate-900">{content.formTitle}</h4>

        <div className="mt-5 space-y-4">
          {content.fields.map((field) => {
            if (field.type === 'checkbox') {
              return (
                <div key={field.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <label className="flex items-start gap-2.5 text-sm text-slate-800">
                    <input
                      type="checkbox"
                      checked={Boolean(field.defaultChecked)}
                      readOnly
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    <span className="font-medium">{field.label}</span>
                  </label>
                  {field.disclosure && (
                    <p className="mt-2 pl-6 text-xs text-slate-500 leading-relaxed">{field.disclosure}</p>
                  )}
                  {field.defaultChecked && (
                    <p className="mt-2 pl-6 text-xs font-semibold text-rose-600">
                      Compliance Warning: Consent checkbox must NOT be preselected!
                    </p>
                  )}
                </div>
              );
            }

            if (field.type === 'select') {
              return (
                <div key={field.id}>
                  <label className="label-text">
                    {field.label} {field.required && <span className="text-rose-500">*</span>}
                  </label>
                  <select className="input-field" disabled defaultValue="">
                    <option value="">Select program…</option>
                    {field.options?.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
              );
            }

            return (
              <div key={field.id}>
                <label className="label-text">
                  {field.label} {field.required && <span className="text-rose-500">*</span>}
                </label>
                <input
                  type={field.type}
                  disabled
                  placeholder={field.placeholder}
                  className="input-field"
                />
              </div>
            );
          })}

          <button type="button" disabled className="btn-primary w-full opacity-90">
            {content.submitButtonText}
          </button>
          <p className="text-[11px] text-slate-400 text-center leading-relaxed">{content.privacyNote}</p>
        </div>
      </div>
    );
  }

  const updateField = (index: number, patch: Partial<RegistrationFormContent['fields'][number]>) => {
    const nextFields = content.fields.map((f, i) => (i === index ? { ...f, ...patch } : f));
    onChange({ ...content, fields: nextFields });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="label-text">Form Title</label>
          <input
            type="text"
            className="input-field"
            value={content.formTitle}
            onChange={(e) => onChange({ ...content, formTitle: e.target.value })}
          />
        </div>
        <div>
          <label className="label-text">Submit Button Text</label>
          <input
            type="text"
            className="input-field"
            value={content.submitButtonText}
            onChange={(e) => onChange({ ...content, submitButtonText: e.target.value })}
          />
        </div>
      </div>

      <div>
        <label className="label-text">Privacy Note</label>
        <textarea
          rows={2}
          className="input-field"
          value={content.privacyNote}
          onChange={(e) => onChange({ ...content, privacyNote: e.target.value })}
        />
      </div>

      <div className="space-y-3 border-t border-slate-100 pt-4">
        <p className="text-sm font-semibold text-slate-800">Form Fields &amp; Email Consent Controls</p>
        {content.fields.map((field, idx) => (
          <div key={field.id} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                {field.id} ({field.purpose || 'custom'})
              </span>
              <select
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                value={field.type}
                onChange={(e) =>
                  updateField(idx, {
                    type: e.target.value as RegistrationFormContent['fields'][number]['type']
                  })
                }
              >
                <option value="text">text</option>
                <option value="email">email</option>
                <option value="tel">tel</option>
                <option value="select">select</option>
                <option value="checkbox">checkbox</option>
              </select>
            </div>
            <input
              type="text"
              className="input-field py-1.5 text-xs"
              value={field.label}
              onChange={(e) => updateField(idx, { label: e.target.value })}
            />
            {field.purpose === 'email_consent' && (
              <>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Consent Disclosure Statement
                  </label>
                  <textarea
                    rows={2}
                    className="input-field text-xs"
                    value={field.disclosure || ''}
                    onChange={(e) => updateField(idx, { disclosure: e.target.value })}
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(field.defaultChecked)}
                    onChange={(e) => updateField(idx, { defaultChecked: e.target.checked })}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                  />
                  <span>Preselect checkbox by default (will be blocked by server compliance!)</span>
                </label>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
