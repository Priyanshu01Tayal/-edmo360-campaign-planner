import { useEffect, useState } from 'react';
import { Cpu, ShieldCheck, UserCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { MetaConfig } from '../types';
import { SkeletonBlock } from '../components/StatusUI';

export function SettingsPage() {
  const { user } = useAuth();
  const [config, setConfig] = useState<MetaConfig | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getMetaConfig()
      .then((res) => setConfig(res))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Settings &amp; Profile</h1>
        <p className="mt-1 text-sm text-slate-500">
          Account role, active text generator architecture, and documented planning assumptions.
        </p>
      </div>

      {/* User Profile */}
      <div className="card p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
            <UserCircle2 className="h-7 w-7" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">{user?.name}</h2>
            <p className="text-sm text-slate-500">{user?.title}</p>
            <p className="mt-0.5 font-mono text-xs text-slate-600">{user?.email}</p>
          </div>
        </div>
        <span className="inline-flex w-fit items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
          Role: {user?.role}
        </span>
      </div>

      {loading ? (
        <SkeletonBlock className="h-64" />
      ) : (
        config && (
          <>
            {/* Generator Status */}
            <div className="card p-6 space-y-3">
              <div className="flex items-center gap-2.5">
                <Cpu className="h-5 w-5 text-indigo-600" />
                <h2 className="text-base font-semibold text-slate-900">Text Generation Engine</h2>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Active Implementation</p>
                  <p className="mt-1 font-bold text-slate-900 uppercase">
                    {config.textGenerator === 'llm' ? 'LLMGenerator' : 'TemplateGenerator (Default)'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {config.textGenerator === 'template'
                      ? 'Deterministic offline generator requiring no API key or external internet.'
                      : 'Reads credentials strictly from server environment variables.'}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Optional LLM API Key</p>
                  <p className="mt-1 font-bold text-slate-900">
                    {config.llmConfigured ? 'Configured (server env)' : 'Not configured'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    API keys are never sent to or exposed in the browser.
                  </p>
                </div>
              </div>
            </div>

            {/* Channel Assumptions */}
            <div className="card overflow-hidden">
              <div className="border-b border-slate-100 px-6 py-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Channel Cost &amp; Character Limit Assumptions
                </h2>
                <p className="text-xs text-slate-500">
                  Fictional demo assumptions for Connected University planning (USD).
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Channel
                      </th>
                      <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Fictional CPR
                      </th>
                      <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Headline Limit
                      </th>
                      <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Description Limit
                      </th>
                      <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                        CTA Limit
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {config.channels.map((ch) => (
                      <tr key={ch.channel}>
                        <td className="px-5 py-3 font-medium text-slate-900">{ch.channel}</td>
                        <td className="px-5 py-3 text-right tabular-nums">${ch.costPerRegistration}</td>
                        <td className="px-5 py-3 text-right tabular-nums">{ch.limits.headline} chars</td>
                        <td className="px-5 py-3 text-right tabular-nums">{ch.limits.description} chars</td>
                        <td className="px-5 py-3 text-right tabular-nums">{ch.limits.callToAction} chars</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Compliance Guardrails */}
            <div className="card p-6 space-y-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                <h2 className="text-base font-semibold text-slate-900">Compliance Guardrails</h2>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{config.complianceNote}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {config.prohibitedPatterns.map((p) => (
                  <span
                    key={p.code}
                    className="rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700 ring-1 ring-inset ring-rose-200"
                  >
                    {p.label}
                  </span>
                ))}
              </div>
            </div>
          </>
        )
      )}
    </div>
  );
}
