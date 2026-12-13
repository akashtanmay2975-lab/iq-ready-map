import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthContextProvider } from './components/AuthContext';
import { Layout } from './components/Layout';
import { ProtectedRoute, RoleRoute } from './components/ProtectedRoute';
import { Spinner } from './components/ui';
import { AlertsPage } from './pages/Alerts';
import { DashboardPage } from './pages/Dashboard';
import { EvidencePage } from './pages/Evidence';
import { LoginPage } from './pages/Login';
import { ProfilePage } from './pages/Profile';
import { RiskPage } from './pages/Risk';
import { StandardsPage } from './pages/Standards';

const NetworkPage = lazy(() =>
  import('./pages/Network').then((module) => ({
    default: module.NetworkPage,
  })),
);

export function App() {
  return (
    <AuthContextProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route
                path="network"
                element={
                  <Suspense fallback={<Spinner label="Loading network map…" />}>
                    <NetworkPage />
                  </Suspense>
                }
              />
              <Route path="standards" element={<StandardsPage />} />
              <Route path="profile" element={<ProfilePage />} />

              <Route
                element={
                  <RoleRoute roles={['procurement', 'security', 'admin']} />
                }
              >
                <Route path="evidence" element={<EvidencePage />} />
                <Route path="risk" element={<RiskPage />} />
              </Route>

              <Route element={<RoleRoute roles={['security', 'admin']} />}>
                <Route path="alerts" element={<AlertsPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthContextProvider>
  );
}
