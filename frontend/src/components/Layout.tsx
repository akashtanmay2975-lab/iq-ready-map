import { useEffect, useState } from 'react';
import {
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import type { ComponentType } from 'react';
import { useAuth } from './AuthContext';
import { ROLE_META } from '../lib/constants';
import type { Role } from '../types';
import { api } from '../lib/api';
import { Brand } from './Brand';
import {
  BellIcon,
  CloseIcon,
  DashboardIcon,
  EvidenceIcon,
  LogoutIcon,
  MenuIcon,
  NetworkIcon,
  RiskIcon,
  StandardsIcon,
  UserIcon,
  type IconProps,
} from './icons';

interface NavItem {
  label: string;
  to: string;
  icon: ComponentType<IconProps>;
  roles: Role[];
  hint?: string;
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    to: '/dashboard',
    icon: DashboardIcon,
    roles: ['procurement', 'security', 'admin', 'partner'],
  },
  {
    label: 'Evidence',
    to: '/evidence',
    icon: EvidenceIcon,
    roles: ['procurement', 'security', 'admin'],
  },
  {
    label: 'Network map',
    to: '/network',
    icon: NetworkIcon,
    roles: ['procurement', 'security', 'admin', 'partner'],
  },
  {
    label: 'Risk analysis',
    to: '/risk',
    icon: RiskIcon,
    roles: ['procurement', 'security', 'admin'],
  },
  {
    label: 'Alerts',
    to: '/alerts',
    icon: BellIcon,
    roles: ['security', 'admin'],
  },
  {
    label: 'Standards',
    to: '/standards',
    icon: StandardsIcon,
    roles: ['procurement', 'security', 'admin', 'partner'],
  },
  {
    label: 'Profile',
    to: '/profile',
    icon: UserIcon,
    roles: ['procurement', 'security', 'admin', 'partner'],
  },
];

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/evidence': 'Evidence intake',
  '/network': 'Network map',
  '/risk': 'Risk analysis',
  '/alerts': 'Alert center',
  '/standards': 'PQC standards',
  '/profile': 'Profile',
};

function initials(name: string) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function Layout() {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;

    const check = async () => {
      try {
        await api.health();
        if (active) setApiOnline(true);
      } catch {
        if (active) setApiOnline(false);
      }
    };

    void check();
    const interval = window.setInterval(() => void check(), 20000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  if (!user || !role) return null;

  const allowedNav = NAV_ITEMS.filter((item) => item.roles.includes(role));
  const pageTitle = PAGE_TITLES[location.pathname] ?? 'Q-READY MAP';

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-secondary-50">
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-40 bg-secondary-950/50 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-white/10 bg-secondary-950 text-white transition-transform duration-200 ease-out lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <Brand dark />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-primary-200 hover:bg-white/10 lg:hidden"
            aria-label="Close menu"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-5">
          <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-primary-300/60">
            Workspace
          </p>
          <nav className="space-y-1">
            {allowedNav.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                      isActive
                        ? 'bg-white/10 text-white shadow-inner'
                        : 'text-primary-100/70 hover:bg-white/5 hover:text-white'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                          isActive
                            ? 'bg-accent-500/20 text-accent-300'
                            : 'bg-white/5 text-primary-200/70 group-hover:text-white'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span>{item.label}</span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary-300/60">
                API status
              </p>
              <span
                className={`h-2 w-2 rounded-full ${
                  apiOnline === true
                    ? 'bg-success-400'
                    : apiOnline === false
                      ? 'bg-warning-400'
                      : 'animate-pulse-soft bg-secondary-400'
                }`}
              />
            </div>
            <p className="mt-2 text-xs font-semibold text-white">
              {apiOnline === true
                ? 'Live API connected'
                : apiOnline === false
                  ? 'Demo mode active'
                  : 'Checking connection'}
            </p>
            <p className="mt-1 text-[11px] leading-5 text-primary-200/60">
              {apiOnline === false
                ? 'Synthetic network data is being used. Start the FastAPI backend to sync live records.'
                : 'Evidence and network records sync with the FastAPI backend.'}
            </p>
          </div>
        </div>

        <div className="border-t border-white/10 p-3">
          <div className="flex items-center gap-3 rounded-xl bg-white/[0.04] p-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent-400 to-primary-500 text-xs font-bold text-white">
              {initials(user.name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">{user.name}</p>
              <p className="truncate text-[11px] text-primary-200/60">
                {ROLE_META[role].label}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg p-1.5 text-primary-200/70 transition hover:bg-white/10 hover:text-white"
              aria-label="Log out"
              title="Log out"
            >
              <LogoutIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 border-b border-secondary-200/80 bg-white/85 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-secondary-600 hover:bg-secondary-100 lg:hidden"
              aria-label="Open navigation"
            >
              <MenuIcon className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-secondary-400">
                Q-READY MAP
              </p>
              <h2 className="truncate text-sm font-bold text-secondary-900">
                {pageTitle}
              </h2>
            </div>

            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <span className="hidden items-center gap-1.5 rounded-full border border-secondary-200 bg-secondary-50 px-3 py-1.5 text-[11px] font-semibold text-secondary-600 md:inline-flex">
                <StandardsIcon className="h-3.5 w-3.5 text-primary-600" />
                NIST FIPS 203 · 204 · 205
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold ring-1 ring-inset ${
                  apiOnline === true
                    ? 'bg-success-50 text-success-700 ring-success-200'
                    : apiOnline === false
                      ? 'bg-warning-50 text-warning-700 ring-warning-200'
                      : 'bg-secondary-100 text-secondary-600 ring-secondary-200'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    apiOnline === true
                      ? 'bg-success-500'
                      : apiOnline === false
                        ? 'bg-warning-500'
                        : 'bg-secondary-400'
                  }`}
                />
                {apiOnline === true
                  ? 'Live API'
                  : apiOnline === false
                    ? 'Demo mode'
                    : 'Checking'}
              </span>
              <span
                className={`hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold ring-1 ring-inset sm:inline-flex ${ROLE_META[role].accent}`}
              >
                {ROLE_META[role].short}
              </span>
            </div>
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-7xl animate-fade-up">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
