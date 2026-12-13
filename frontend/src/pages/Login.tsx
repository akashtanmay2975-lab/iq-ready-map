import { useState, type ComponentType, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../components/AuthContext';
import { Brand } from '../components/Brand';
import { DEMO_USERS, ROLE_META } from '../lib/constants';
import type { Role } from '../types';
import {
  BellIcon,
  DashboardIcon,
  EvidenceIcon,
  LockIcon,
  NetworkIcon,
  SparklesIcon,
  StandardsIcon,
  UserIcon,
  type IconProps,
} from '../components/icons';

const ROLE_ICONS: Record<Role, ComponentType<IconProps>> = {
  procurement: EvidenceIcon,
  security: DashboardIcon,
  admin: BellIcon,
  partner: UserIcon,
};

const ROLE_ORDER: Role[] = ['procurement', 'security', 'admin', 'partner'];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState<Role>('procurement');
  const [name, setName] = useState(DEMO_USERS.procurement.name);
  const [email, setEmail] = useState(DEMO_USERS.procurement.email);
  const [organization, setOrganization] = useState(
    DEMO_USERS.procurement.organization,
  );

  const selectRole = (nextRole: Role) => {
    const demo = DEMO_USERS[nextRole];
    setRole(nextRole);
    setName(demo.name);
    setEmail(demo.email);
    setOrganization(demo.organization);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const demo = DEMO_USERS[role];
    login({
      ...demo,
      name: name.trim() || demo.name,
      email: email.trim() || demo.email,
      organization: organization.trim() || demo.organization,
    });
    navigate('/dashboard', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-secondary-50">
      <section className="relative hidden w-[55%] overflow-hidden bg-secondary-950 p-10 text-white lg:flex lg:flex-col">
        <div className="absolute inset-0 bg-radial-fade" />
        <div className="absolute inset-0 bg-grid opacity-40" />
        <div className="relative z-10 flex items-center justify-between">
          <Brand dark />
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-primary-100/80">
            <span className="h-1.5 w-1.5 rounded-full bg-success-400" />
            Assessment engine online
          </span>
        </div>

        <div className="relative z-10 mt-auto max-w-xl pb-6">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-accent-300/20 bg-accent-500/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-accent-300">
            <SparklesIcon className="h-3.5 w-3.5" />
            Post-quantum supply chain intelligence
          </p>
          <h1 className="text-balance text-4xl font-extrabold leading-[1.1] tracking-tight xl:text-5xl">
            See quantum risk across your entire supplier network.
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-7 text-primary-100/70">
            Q-READY MAP turns fragmented cryptography evidence into a ranked,
            confidence-weighted picture of network exposure — aligned to NIST
            FIPS 203, 204 and 205.
          </p>

          <div className="relative mt-10 rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-sm">
            <svg
              viewBox="0 0 520 200"
              className="h-auto w-full"
              fill="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="edge" x1="0" y1="0" x2="1" y2="1">
                  <stop stopColor="#22d3ee" stopOpacity=".65" />
                  <stop offset="1" stopColor="#5f8bff" stopOpacity=".18" />
                </linearGradient>
              </defs>
              <g stroke="url(#edge)" strokeWidth="1.4">
                <path d="M70 60 190 40M70 60 170 120M70 60 130 165M190 40 300 75M190 40 260 30M170 120 300 75M170 120 260 160M130 165 260 160M300 75 420 50M300 75 410 120M260 160 410 120M420 50 470 90M410 120 470 90" />
              </g>
              <g>
                <circle cx="70" cy="60" r="13" fill="#1e34ae" stroke="#93b4ff" strokeWidth="2" />
                <circle cx="190" cy="40" r="10" fill="#155e75" stroke="#67e8f9" strokeWidth="2" />
                <circle cx="170" cy="120" r="16" fill="#1e34ae" stroke="#93b4ff" strokeWidth="2" />
                <circle cx="130" cy="165" r="9" fill="#0f172a" stroke="#67e8f9" strokeWidth="2" />
                <circle cx="300" cy="75" r="18" fill="#0e7490" stroke="#a5f3fc" strokeWidth="2" />
                <circle cx="260" cy="30" r="8" fill="#1e34ae" stroke="#93b4ff" strokeWidth="2" />
                <circle cx="260" cy="160" r="12" fill="#1e34ae" stroke="#93b4ff" strokeWidth="2" />
                <circle cx="420" cy="50" r="10" fill="#065f46" stroke="#6ee7b7" strokeWidth="2" />
                <circle cx="410" cy="120" r="14" fill="#1e34ae" stroke="#93b4ff" strokeWidth="2" />
                <circle cx="470" cy="90" r="7" fill="#155e75" stroke="#67e8f9" strokeWidth="2" />
              </g>
              <g fill="#e0f2fe" fontFamily="Inter, sans-serif" fontSize="9" fontWeight="600">
                <text x="88" y="64">Supplier</text>
                <text x="204" y="44">Carrier</text>
                <text x="190" y="124">Customs</text>
                <text x="142" y="169">Port</text>
                <text x="322" y="79">Manufacturer</text>
                <text x="422" y="144">Logistics hub</text>
              </g>
            </svg>
            <div className="mt-2 grid grid-cols-3 gap-3 border-t border-white/10 pt-4 text-left">
              <div>
                <p className="text-2xl font-bold text-white">75%</p>
                <p className="text-[10px] uppercase tracking-wider text-primary-200/60">
                  Network exposure
                </p>
              </div>
              <div>
                <p className="text-2xl font-bold text-white">8</p>
                <p className="text-[10px] uppercase tracking-wider text-primary-200/60">
                  Partners mapped
                </p>
              </div>
              <div>
                <p className="text-2xl font-bold text-white">3</p>
                <p className="text-[10px] uppercase tracking-wider text-primary-200/60">
                  NIST standards
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-auto flex items-center justify-between border-t border-white/10 pt-5 text-[11px] text-primary-200/50">
          <span>Q-READY MAP · Hackathon demonstration</span>
          <span className="inline-flex items-center gap-1.5">
            <StandardsIcon className="h-3.5 w-3.5" />
            NIST-aligned
          </span>
        </div>
      </section>

      <section className="flex flex-1 items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Brand />
            <span className="rounded-full bg-success-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-success-700 ring-1 ring-inset ring-success-200">
              Demo
            </span>
          </div>

          <div className="mb-8">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">
              Welcome to Q-READY MAP
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-secondary-900">
              Enter your workspace
            </h2>
            <p className="mt-2 text-sm leading-6 text-secondary-500">
              Choose a role to experience a tailored quantum readiness view.
              This demo environment does not require a password.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <span className="label-field">Select your role</span>
              <div className="grid grid-cols-2 gap-2.5">
                {ROLE_ORDER.map((item) => {
                  const Icon = ROLE_ICONS[item];
                  const selected = item === role;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => selectRole(item)}
                      className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                        selected
                          ? 'border-primary-400 bg-primary-50 shadow-sm ring-2 ring-primary-100'
                          : 'border-secondary-200 bg-white hover:border-primary-200 hover:bg-secondary-50'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          selected
                            ? 'bg-primary-600 text-white'
                            : 'bg-secondary-100 text-secondary-500'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span>
                        <span className="block text-xs font-bold text-secondary-900">
                          {ROLE_META[item].short}
                        </span>
                        <span className="mt-0.5 block text-[10px] leading-4 text-secondary-500">
                          {ROLE_META[item].label}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="label-field" htmlFor="name">
                Full name
              </label>
              <input
                id="name"
                className="input-field"
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="label-field" htmlFor="email">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  className="input-field"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
              <div>
                <label className="label-field" htmlFor="organization">
                  Organization
                </label>
                <input
                  id="organization"
                  className="input-field"
                  value={organization}
                  onChange={(event) => setOrganization(event.target.value)}
                  autoComplete="organization"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary-600 text-sm font-bold text-white shadow-lg shadow-primary-600/20 transition hover:bg-primary-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
            >
              <LockIcon className="h-4 w-4" />
              Continue to workspace
            </button>
          </form>

          <div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-secondary-400">
            <NetworkIcon className="h-3.5 w-3.5" />
            Role-based demo access · No credentials stored
          </div>
        </div>
      </section>
    </div>
  );
}
