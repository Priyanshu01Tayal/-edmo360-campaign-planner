import { Check } from 'lucide-react';
import { CampaignState } from '../types';

export type WorkspaceTab = 'brief' | 'plan' | 'assets' | 'launch' | 'audit';

interface StepItem {
  id: WorkspaceTab;
  label: string;
  subtitle: string;
  completedStates: CampaignState[];
  activeStates: CampaignState[];
  unlocked: boolean;
}

export function CampaignStepper({
  state,
  activeTab,
  onSelectTab
}: {
  state: CampaignState;
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
}) {
  const steps: StepItem[] = [
    {
      id: 'brief',
      label: 'Event Brief',
      subtitle: 'Details & goals',
      completedStates: ['RECOMMENDATIONS_READY', 'PLAN_APPROVED', 'ASSETS_GENERATED', 'READY_TO_LAUNCH', 'LAUNCHED'],
      activeStates: ['BRIEF_CREATED'],
      unlocked: true
    },
    {
      id: 'plan',
      label: 'Channel Plan',
      subtitle: 'Budget & approvals',
      completedStates: ['PLAN_APPROVED', 'ASSETS_GENERATED', 'READY_TO_LAUNCH', 'LAUNCHED'],
      activeStates: ['RECOMMENDATIONS_READY'],
      unlocked: true
    },
    {
      id: 'assets',
      label: 'Assets & Compliance',
      subtitle: 'Ads, page & form',
      completedStates: ['READY_TO_LAUNCH', 'LAUNCHED'],
      activeStates: ['PLAN_APPROVED', 'ASSETS_GENERATED'],
      unlocked: ['PLAN_APPROVED', 'ASSETS_GENERATED', 'READY_TO_LAUNCH', 'LAUNCHED'].includes(state)
    },
    {
      id: 'launch',
      label: 'Launch',
      subtitle: 'Confirm & track',
      completedStates: ['LAUNCHED'],
      activeStates: ['READY_TO_LAUNCH'],
      unlocked: ['ASSETS_GENERATED', 'READY_TO_LAUNCH', 'LAUNCHED'].includes(state)
    }
  ];

  return (
    <nav aria-label="Campaign workflow steps" className="card p-3 sm:p-4">
      <ol className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {steps.map((step, index) => {
          const isCompleted = step.completedStates.includes(state);
          const isSelected = activeTab === step.id;
          const isStageCurrent = step.activeStates.includes(state);

          return (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => onSelectTab(step.id)}
                disabled={!step.unlocked}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                  isSelected
                    ? 'bg-indigo-50 ring-1 ring-inset ring-indigo-300'
                    : step.unlocked
                      ? 'hover:bg-slate-50'
                      : 'cursor-not-allowed opacity-50'
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                    isCompleted
                      ? 'bg-emerald-600 text-white'
                      : isSelected || isStageCurrent
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {isCompleted ? <Check className="h-4 w-4" /> : index + 1}
                </span>
                <span className="min-w-0">
                  <span
                    className={`block truncate text-sm font-semibold ${
                      isSelected ? 'text-indigo-900' : 'text-slate-900'
                    }`}
                  >
                    {step.label}
                  </span>
                  <span className="block truncate text-xs text-slate-500">{step.subtitle}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
