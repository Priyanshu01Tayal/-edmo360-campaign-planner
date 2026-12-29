import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { DashboardLayout } from './layouts/DashboardLayout';
import { LoginPage } from './pages/LoginPage';
import { AccessRestrictedPage } from './pages/AccessRestrictedPage';
import { OverviewPage } from './pages/OverviewPage';
import { CampaignsPage } from './pages/CampaignsPage';
import { CreateCampaignPage } from './pages/CreateCampaignPage';
import { CampaignWorkspacePage } from './pages/CampaignWorkspacePage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { SettingsPage } from './pages/SettingsPage';

function MarketingRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading EDMO 360…
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== 'MARKETING') {
    return <Navigate to="/access-restricted" replace />;
  }

  return <DashboardLayout>{children}</DashboardLayout>;
}

function AuthenticatedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading EDMO 360…
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/access-restricted"
              element={
                <AuthenticatedRoute>
                  <AccessRestrictedPage />
                </AuthenticatedRoute>
              }
            />
            <Route
              path="/"
              element={
                <MarketingRoute>
                  <OverviewPage />
                </MarketingRoute>
              }
            />
            <Route
              path="/campaigns"
              element={
                <MarketingRoute>
                  <CampaignsPage />
                </MarketingRoute>
              }
            />
            <Route
              path="/campaigns/new"
              element={
                <MarketingRoute>
                  <CreateCampaignPage />
                </MarketingRoute>
              }
            />
            <Route
              path="/campaigns/:id"
              element={
                <MarketingRoute>
                  <CampaignWorkspacePage />
                </MarketingRoute>
              }
            />
            <Route
              path="/audit"
              element={
                <MarketingRoute>
                  <AuditLogsPage />
                </MarketingRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <MarketingRoute>
                  <SettingsPage />
                </MarketingRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
