import React, { useState } from 'react';
import { AlertCircle, Calendar, DollarSign, Sparkles, Target, Users } from 'lucide-react';
import { ACADEMIC_PROGRAMS, EVENT_TYPES, EventBrief } from '../../types';
import { futureDateInputValue } from '../../utils/format';

const TIME_ZONES = [
  'America/New_York (ET)',
  'America/Chicago (CT)',
  'America/Denver (MT)',
  'America/Los_Angeles (PT)',
  'UTC'
];

const SAMPLE_BRIEFS: Array<{ label: string; brief: EventBrief }> = [
  {
    label: 'Online MBA Webinar ($4,000)',
    brief: {
      eventType: 'Webinar',
      program: 'Online MBA',
      title: 'Online MBA Executive Career Webinar',
      date: futureDateInputValue(21),
      time: '18:00',
      timeZone: 'America/New_York (ET)',
      targetAudience: 'Working professionals with 3–10 years of experience exploring flexible leadership degrees',
      registrationGoal: 180,
      paidBudget: 4000
    }
  },
  {
    label: 'MS Data Science Open House ($3,000)',
    brief: {
      eventType: 'Virtual Open House',
      program: 'MS Data Science',
      title: 'MS Data Science Fall Virtual Open House',
      date: futureDateInputValue(30),
      time: '17:30',
      timeZone: 'America/Chicago (CT)',
      targetAudience: 'Quantitative analysts, developers, and STEM graduates interested in machine learning',
      registrationGoal: 120,
      paidBudget: 3000
    }
  },
  {
    label: 'BBA Campus Visit ($1,800)',
    brief: {
      eventType: 'Campus Open House',
      program: 'Bachelor of Business Administration',
      title: 'BBA Prospective Student Campus Open House',
      date: futureDateInputValue(42),
      time: '10:00',
      timeZone: 'America/New_York (ET)',
      targetAudience: 'High school seniors and community college transfer students interested in business',
      registrationGoal: 110,
      paidBudget: 1800
    }
  }
];

interface EventBriefFormProps {
  initialBrief?: EventBrief;
  submitLabel: string;
  loading?: boolean;
  readOnly?: boolean;
  showPresets?: boolean;
  warningBanner?: string;
  onSubmit: (brief: EventBrief) => Promise<void> | void;
}

export function EventBriefForm({
  initialBrief,
  submitLabel,
  loading = false,
  readOnly = false,
  showPresets = false,
  warningBanner,
  onSubmit
}: EventBriefFormProps) {
  const [form, setForm] = useState<EventBrief>(
    initialBrief ?? {
      eventType: 'Webinar',
      program: 'Online MBA',
      title: '',
      date: futureDateInputValue(21),
      time: '18:00',
      timeZone: 'America/New_York (ET)',
      targetAudience: '',
      registrationGoal: 150,
      paidBudget: 3500
    }
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  const updateField = <K extends keyof EventBrief>(key: K, value: EventBrief[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!form.title.trim() || form.title.trim().length < 5) {
      next.title = 'Event title must be at least 5 characters.';
    }
    if (!form.date) {
      next.date = 'Event date is required.';
    } else {
      const d = new Date(`${form.date}T00:00:00Z`);
      const min = new Date();
      min.setUTCHours(0, 0, 0, 0);
      min.setUTCDate(min.getUTCDate() - 1);
      if (Number.isNaN(d.getTime()) || d < min) {
        next.date = 'Event date must be today or in the future.';
      }
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.time)) {
      next.time = 'Select a valid time (HH:mm).';
    }
    if (!form.targetAudience.trim() || form.targetAudience.trim().length < 8) {
      next.targetAudience = 'Describe the target audience (at least 8 characters).';
    }
    if (!Number.isInteger(Number(form.registrationGoal)) || Number(form.registrationGoal) < 1) {
      next.registrationGoal = 'Registration goal must be a positive whole number.';
    }
    if (!Number.isFinite(Number(form.paidBudget)) || Number(form.paidBudget) < 100) {
      next.paidBudget = 'Paid advertising budget must be at least $100 USD.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !validate()) return;
    await onSubmit({
      ...form,
      title: form.title.trim(),
      targetAudience: form.targetAudience.trim(),
      registrationGoal: Number(form.registrationGoal),
      paidBudget: Number(form.paidBudget)
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {showPresets && !readOnly && (
        <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-4">
          <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-800">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Load Fictional Sample Brief</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_BRIEFS.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => {
                  setForm(sample.brief);
                  setErrors({});
                }}
                className="rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 shadow-sm transition hover:bg-indigo-600 hover:text-white"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {warningBanner && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>{warningBanner}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div>
          <label htmlFor="brief-event-type" className="label-text">
            Event Type <span className="text-rose-500">*</span>
          </label>
          <select
            id="brief-event-type"
            className="input-field"
            disabled={readOnly}
            value={form.eventType}
            onChange={(e) => updateField('eventType', e.target.value as EventBrief['eventType'])}
          >
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="brief-program" className="label-text">
            Academic Program <span className="text-rose-500">*</span>
          </label>
          <select
            id="brief-program"
            className="input-field"
            disabled={readOnly}
            value={form.program}
            onChange={(e) => updateField('program', e.target.value as EventBrief['program'])}
          >
            {ACADEMIC_PROGRAMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <label htmlFor="brief-title" className="label-text">
            Event Title <span className="text-rose-500">*</span>
          </label>
          <input
            id="brief-title"
            type="text"
            className={`input-field ${errors.title ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : ''}`}
            disabled={readOnly}
            placeholder="e.g., Online MBA Spring Executive Webinar"
            value={form.title}
            onChange={(e) => updateField('title', e.target.value)}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'brief-title-error' : undefined}
          />
          {errors.title && (
            <p id="brief-title-error" className="mt-1 text-xs font-medium text-rose-600">
              {errors.title}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="brief-date" className="label-text flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <span>
              Event Date <span className="text-rose-500">*</span>
            </span>
          </label>
          <input
            id="brief-date"
            type="date"
            className={`input-field ${errors.date ? 'border-rose-400' : ''}`}
            disabled={readOnly}
            value={form.date}
            onChange={(e) => updateField('date', e.target.value)}
            aria-invalid={Boolean(errors.date)}
          />
          {errors.date && <p className="mt-1 text-xs font-medium text-rose-600">{errors.date}</p>}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="brief-time" className="label-text">
              Start Time <span className="text-rose-500">*</span>
            </label>
            <input
              id="brief-time"
              type="time"
              className={`input-field ${errors.time ? 'border-rose-400' : ''}`}
              disabled={readOnly}
              value={form.time}
              onChange={(e) => updateField('time', e.target.value)}
            />
            {errors.time && <p className="mt-1 text-xs font-medium text-rose-600">{errors.time}</p>}
          </div>

          <div>
            <label htmlFor="brief-tz" className="label-text">
              Time Zone <span className="text-rose-500">*</span>
            </label>
            <select
              id="brief-tz"
              className="input-field"
              disabled={readOnly}
              value={form.timeZone}
              onChange={(e) => updateField('timeZone', e.target.value)}
            >
              {TIME_ZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="md:col-span-2">
          <label htmlFor="brief-audience" className="label-text flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-slate-400" />
            <span>
              Target Audience <span className="text-rose-500">*</span>
            </span>
          </label>
          <textarea
            id="brief-audience"
            rows={2}
            className={`input-field resize-none ${errors.targetAudience ? 'border-rose-400' : ''}`}
            disabled={readOnly}
            placeholder="Describe prospective learners, career stage, location, or interests…"
            value={form.targetAudience}
            onChange={(e) => updateField('targetAudience', e.target.value)}
            aria-invalid={Boolean(errors.targetAudience)}
          />
          {errors.targetAudience && (
            <p className="mt-1 text-xs font-medium text-rose-600">{errors.targetAudience}</p>
          )}
        </div>

        <div>
          <label htmlFor="brief-goal" className="label-text flex items-center gap-1.5">
            <Target className="h-3.5 w-3.5 text-slate-400" />
            <span>
              Registration Goal <span className="text-rose-500">*</span>
            </span>
          </label>
          <input
            id="brief-goal"
            type="number"
            min={1}
            step={1}
            className={`input-field ${errors.registrationGoal ? 'border-rose-400' : ''}`}
            disabled={readOnly}
            value={form.registrationGoal}
            onChange={(e) => updateField('registrationGoal', Number(e.target.value))}
          />
          {errors.registrationGoal && (
            <p className="mt-1 text-xs font-medium text-rose-600">{errors.registrationGoal}</p>
          )}
        </div>

        <div>
          <label htmlFor="brief-budget" className="label-text flex items-center gap-1.5">
            <DollarSign className="h-3.5 w-3.5 text-slate-400" />
            <span>
              Paid Advertising Budget (USD) <span className="text-rose-500">*</span>
            </span>
          </label>
          <input
            id="brief-budget"
            type="number"
            min={100}
            step={50}
            className={`input-field ${errors.paidBudget ? 'border-rose-400' : ''}`}
            disabled={readOnly}
            value={form.paidBudget}
            onChange={(e) => updateField('paidBudget', Number(e.target.value))}
          />
          {errors.paidBudget && (
            <p className="mt-1 text-xs font-medium text-rose-600">{errors.paidBudget}</p>
          )}
        </div>
      </div>

      {!readOnly && (
        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Saving…' : submitLabel}
          </button>
        </div>
      )}
    </form>
  );
}
