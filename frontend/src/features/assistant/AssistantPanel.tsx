import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Bot, Send, Sparkles, User as UserIcon, X } from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';

interface ChatMessage {
  id: number;
  role: 'assistant' | 'user';
  text: string;
}

export function AssistantPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      role: 'assistant',
      text: 'Describe an admissions event and I will extract the brief and prepare channel recommendations using the same server validation and approval gates. Example: "Plan a webinar for the Online MBA on 2027-01-14 at 6:00 PM ET for 180 registrations with $4,000."'
    }
  ]);
  const [input, setInput] = useState('');
  const [draftBrief, setDraftBrief] = useState<Record<string, unknown>>({});
  const [readyToCreate, setReadyToCreate] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;

    setMessages((prev) => [...prev, { id: Date.now(), role: 'user', text }]);
    setInput('');
    setBusy(true);

    try {
      const res = await api.sendAssistantMessage(text, draftBrief, false);
      setDraftBrief(res.extractedBrief);
      setReadyToCreate(res.readyToCreate);
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, role: 'assistant', text: res.reply }
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          text: (err as Error).message || 'Could not process that request.'
        }
      ]);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateFromDraft = async () => {
    if (!readyToCreate || busy) return;
    setBusy(true);
    try {
      const summaryMessage = `Create brief for ${draftBrief.program} ${draftBrief.eventType} on ${draftBrief.date} at ${draftBrief.time} ${draftBrief.timeZone || 'ET'} for ${draftBrief.registrationGoal} registrations with $${draftBrief.paidBudget}`;
      const res = await api.sendAssistantMessage(summaryMessage, draftBrief, true);
      if (res.campaign) {
        showToast({
          type: 'success',
          title: 'Draft campaign created',
          message: 'Recommendations generated. Review and approve the plan in the workspace.'
        });
        setDraftBrief({});
        setReadyToCreate(false);
        onClose();
        navigate(`/campaigns/${res.campaign.id}`);
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not create campaign',
        message: (err as Error).message
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-navy-950/40 backdrop-blur-[1px]" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-label="AI Campaign Planner Assistant"
        className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl border-l border-slate-200"
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-navy-900 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">AI Campaign Assistant</h2>
              <p className="text-[11px] text-slate-300">Rule-based parser • Approval gates enforced</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close assistant"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-navy-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {m.role === 'assistant' && (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                  <Bot className="h-4 w-4" />
                </div>
              )}
              <div
                className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-indigo-600 text-white rounded-br-sm'
                    : 'bg-slate-100 text-slate-800 rounded-bl-sm'
                }`}
              >
                {m.text}
              </div>
              {m.role === 'user' && (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600">
                  <UserIcon className="h-4 w-4" />
                </div>
              )}
            </div>
          ))}

          {Object.keys(draftBrief).length > 0 && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs">
              <p className="font-semibold text-indigo-900 mb-2">Captured Brief Details</p>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-slate-700">
                {Object.entries(draftBrief).map(([k, v]) => (
                  <div key={k} className="truncate">
                    <dt className="text-[10px] uppercase tracking-wide text-slate-500">{k}</dt>
                    <dd className="font-medium text-slate-900 truncate">{String(v)}</dd>
                  </div>
                ))}
              </dl>
              {readyToCreate && (
                <button
                  type="button"
                  onClick={handleCreateFromDraft}
                  disabled={busy}
                  className="btn-primary mt-3 w-full text-xs"
                >
                  <span>Create Draft &amp; Generate Recommendations</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        <form onSubmit={handleSend} className="border-t border-slate-200 p-4 space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="e.g., Plan a webinar for Online MBA…"
              aria-label="Message AI campaign assistant"
              className="input-field flex-1"
            />
            <button type="submit" disabled={busy || !input.trim()} className="btn-primary px-3.5" aria-label="Send message">
              <Send className="h-4 w-4" />
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            Assistant cannot approve plans or launch campaigns automatically.
          </p>
        </form>
      </aside>
    </div>
  );
}
