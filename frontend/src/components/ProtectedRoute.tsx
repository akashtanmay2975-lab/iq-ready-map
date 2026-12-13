import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import type { Role } from '../types';
import { LinkButton } from './ui';
import { LockIcon } from './icons';

export function ProtectedRoute() {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  return <Outlet />;
}

export function RoleRoute({ roles }: { roles: Role[] }) {
  const { user } = useAuth();

  if (!user || !roles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-xl py-16">
        <div className="rounded-2xl border border-secondary-200 bg-white p-8 text-center shadow-card">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-error-50 text-error-600">
            <LockIcon className="h-6 w-6" />
          </div>
          <h2 className="text-xl font-bold text-secondary-900">Access restricted</h2>
          <p className="mt-2 text-sm leading-6 text-secondary-500">
            This workspace is not available for your current role. Switch to a
            procurement, security, or administrator profile to continue.
          </p>
          <LinkButton to="/dashboard" className="mt-6">
            Back to dashboard
          </LinkButton>
        </div>
      </div>
    );
  }

  return <Outlet />;
}
