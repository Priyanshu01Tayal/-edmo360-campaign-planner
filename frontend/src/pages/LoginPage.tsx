import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  GraduationCap,
  Lock,
  ShieldCheck,
  UserCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('marketing@example.edu');
  const [password, setPassword] = useState('Marketing@123');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={user.role === 'MARKETING' ? '/' : '/access-restricted'} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const signedIn = await login(email.trim(), password);
      navigate(signedIn.role === 'MARKETING' ? '/' : '/access-restricted', { replace: true });
    } catch (err) {
      setError((err as Error).message || 'Invalid credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:w-[46%] flex-col justify-between bg-navy-900 p-12 text-white relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-indigo-600/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-blue-500/20 blur-3xl"
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 shadow-lg">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight">EDMO 360</p>
            <p className="text-xs text-slate-400">Connected University • Admissions Marketing</p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h1 className="text-3xl font-bold leading-tight tracking-tight">
            Convert event briefs into compliant, launch-ready admissions campaigns.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Plan channel budgets, generate structured ad copy, landing pages, and registration forms,
            enforce server-side compliance checks, and maintain an immutable audit trail.
          </p>

          <ul className="space-y-3 text-sm text-slate-200">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>Role-based JWT authorization enforced on every API route</span>
            </li>
            <li className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-indigo-400 shrink-0" />
              <span>Automated character limits, claim &amp; consent guardrails</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Lock className="h-4 w-4 text-blue-400 shrink-0" />
              <span>Server-controlled state machine with simulated launch</span>
            </li>
          </ul>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          Fictional demo workspace for Connected University. All emails, budgets, and metrics are simulated.
        </p>
      </div>

      {/* Right Sign-In Form */}
      <div className="flex flex-1 flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-bold text-slate-900">EDMO 360</p>
              <p className="text-xs text-slate-500">Connected University</p>
            </div>
          </div>

          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Sign in to your account</h2>
            <p className="mt-1 text-sm text-slate-500">
              Use one of the fictional demo accounts below to review role permissions.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="card p-6 space-y-4">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="login-email" className="label-text">
                University Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                className="input-field"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.edu"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="label-text">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                className="input-field"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
              {submitting ? 'Signing in…' : 'Sign In'}
            </button>
          </form>

          {/* Fictional Demo Credentials */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Fictional Demo Credentials
              </p>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                Click to fill
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => fillDemo('marketing@example.edu', 'Marketing@123')}
                className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3 text-left transition hover:bg-indigo-50"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-800">
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>Marketing (Full Access)</span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-slate-700">marketing@example.edu</p>
                <p className="font-mono text-[11px] text-slate-500">Marketing@123</p>
              </button>

              <button
                type="button"
                onClick={() => fillDemo('advisor@example.edu', 'Advisor@123')}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-left transition hover:bg-slate-100"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Advisor (HTTP 403 Test)</span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-slate-700">advisor@example.edu</p>
                <p className="font-mono text-[11px] text-slate-500">Advisor@123</p>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
