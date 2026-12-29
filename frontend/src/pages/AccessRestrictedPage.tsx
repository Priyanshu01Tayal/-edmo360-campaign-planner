import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, LogOut, ShieldOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../services/api';

export function AccessRestrictedPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [probeResult, setProbeResult] = useState<{ status: number; message: string } | null>(null);
  const [probing, setProbing] = useState(false);

  const testApiRestriction = async () => {
    setProbing(true);
    try {
      await api.probeProtectedCampaigns();
      setProbeResult({ status: 200, message: 'Unexpectedly allowed.' });
    } catch (err) {
      if (err instanceof ApiError) {
        setProbeResult({ status: err.status, message: err.message });
      } else {
        setProbeResult({ status: 0, message: (err as Error).message });
      }
    } finally {
      setProbing(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-lg card p-8 text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600">
          <ShieldOff className="h-7 w-7" />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            <GraduationCap className="h-3.5 w-3.5" />
            <span>Connected University • EDMO 360</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Access Restricted</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your account (<strong>{user?.email}</strong>) is assigned the{' '}
            <span className="font-semibold text-slate-900">{user?.role}</span> role. Only{' '}
            <strong>MARKETING</strong> users are authorized to access the EDMO 360 AI Campaign Planner.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-xs text-slate-600 space-y-2">
          <p className="font-semibold text-slate-800">Server-Side Enforcement</p>
          <p>
            Permissions are enforced by JWT authentication and Express role middleware. Direct requests to{' '}
            <code className="rounded bg-slate-200 px-1 py-0.5">/api/campaigns</code>,{' '}
            <code className="rounded bg-slate-200 px-1 py-0.5">/api/assets</code>, or{' '}
            <code className="rounded bg-slate-200 px-1 py-0.5">/api/audit</code> return HTTP{' '}
            <strong>403 Forbidden</strong>.
          </p>
          <button
            type="button"
            onClick={testApiRestriction}
            disabled={probing}
            className="btn-secondary mt-2 w-full text-xs py-2"
          >
            {probing ? 'Testing API…' : 'Verify Live API 403 Response'}
          </button>
          {probeResult && (
            <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-800">
              <p className="font-semibold">HTTP {probeResult.status} — Blocked by Server</p>
              <p className="mt-0.5">{probeResult.message}</p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/login');
          }}
          className="btn-primary w-full"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out &amp; Switch Account</span>
        </button>
      </div>
    </div>
  );
}
