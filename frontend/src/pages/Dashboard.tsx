import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../components/AuthContext';
import {
  Badge,
  Callout,
  Card,
  LinkButton,
  PageHeader,
  ProgressBar,
  RiskBadge,
  Skeleton,
  StatCard,
} from '../components/ui';
import {
  ActivityIcon,
  ArrowUpRightIcon,
  BellIcon,
  CheckCircleIcon,
  ClockIcon,
  EvidenceIcon,
  NetworkIcon,
  RiskIcon,
  StandardsIcon,
  UsersIcon,
} from '../components/icons';
import { loadPartnerPortfolio } from '../lib/api';
import { ACTIVITY_FEED } from '../data/demo';
import { PARTNER_ROLE_LABELS } from '../lib/constants';
import {
  calculateRiskScore,
  CRYPTO_LABELS,
  riskLevelFromReadiness,
} from '../lib/risk';
import type { PartnerRecord } from '../types';

const ACTIVITY_STYLES = {
  success: 'bg-success-50 text-success-600',
  error: 'bg-error-50 text-error-600',
  info: 'bg-info-50 text-info-600',
} as const;

export function DashboardPage() {
  const { user, role } = useAuth();
  const [partners, setPartners] = useState<PartnerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    let active = true;
    void loadPartnerPortfolio().then((result) => {
      if (!active) return;
      setPartners(result.partners);
      setLive(result.live);
      setError(result.error);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    const total = partners.length;
    const exposed = partners.filter(
      (partner) => partner.cryptoType === 'rsa' || partner.cryptoType === 'ecc',
    ).length;
    const critical = partners.filter((partner) => partner.readiness < 50).length;
    const averageConfidence =
      total === 0
        ? 0
        : Math.round(
            partners.reduce((sum, partner) => sum + partner.confidence, 0) / total,
          );
    const averageReadiness =
      total === 0
        ? 0
        : Math.round(
            partners.reduce((sum, partner) => sum + partner.readiness, 0) / total,
          );
    return {
      total,
      exposed,
      exposure: total === 0 ? 0 : Math.round((exposed / total) * 100),
      critical,
      averageConfidence,
      averageReadiness,
    };
  }, [partners]);

  const priorityPartners = useMemo(
    () =>
      [...partners]
        .map((partner) => ({
          partner,
          riskScore: calculateRiskScore(partner),
        }))
        .sort((a, b) => {
          const readinessDelta =
            riskLevelFromReadiness(a.partner.readiness) ===
            riskLevelFromReadiness(b.partner.readiness)
              ? 0
              : a.partner.readiness - b.partner.readiness;
          return readinessDelta !== 0 ? readinessDelta : b.riskScore - a.riskScore;
        })
        .slice(0, 4),
    [partners],
  );

  const firstName = user?.name.split(' ')[0] ?? 'there';
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  if (loading) {
    return (
      <div>
        <Skeleton className="mb-6 h-20 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-28" />
          ))}
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-80 lg:col-span-2" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Command center · ${today}`}
        title={`Good morning, ${firstName}`}
        description={`You are viewing the ${role === 'partner' ? 'partner' : role} workspace. Track network exposure, evidence confidence and the PQC migration priority list.`}
        actions={
          <>
            <Badge tone={live ? 'success' : 'warning'}>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  live ? 'bg-success-500' : 'bg-warning-500'
                }`}
              />
              {live ? 'Live API data' : 'Synthetic demo data'}
            </Badge>
            <LinkButton to="/network" variant="secondary" size="sm">
              <NetworkIcon className="h-4 w-4" />
              Network map
            </LinkButton>
            <LinkButton to="/evidence" size="sm">
              <EvidenceIcon className="h-4 w-4" />
              Add evidence
            </LinkButton>
          </>
        }
      />

      {error ? (
        <Callout tone="warning" title="Backend not connected">
          {error}. The dashboard is using the labelled synthetic network so every
          feature remains demonstrable. Start the FastAPI service on port 8000 to
          switch to live records.
        </Callout>
      ) : null}

      <Card className="relative overflow-hidden border-0 !bg-secondary-950 p-0 text-white shadow-lift">
        <div className="absolute inset-0 bg-radial-fade" />
        <div className="absolute inset-0 bg-grid opacity-30" />
        <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.5fr_1fr] lg:items-center">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-accent-300">
              Network-level exposure
            </p>
            <h2 className="mt-3 max-w-xl text-balance text-2xl font-extrabold tracking-tight sm:text-3xl">
              {stats.exposed} of {stats.total} partners still rely on
              quantum-vulnerable cryptography.
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-primary-100/70">
              Risk is weighted by record lifetime, flow criticality and migration
              difficulty. Use the network map to see how exposure propagates
              downstream and where a PQC upgrade buys the most protection.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <LinkButton
                to="/risk"
                size="md"
                className="bg-accent-400 text-secondary-950 hover:bg-accent-300"
              >
                <RiskIcon className="h-4 w-4" />
                Prioritize upgrades
              </LinkButton>
              <LinkButton
                to="/network"
                variant="secondary"
                size="md"
                className="border-white/20 bg-white/5 text-white hover:bg-white/10"
              >
                <NetworkIcon className="h-4 w-4" />
                Explore exposure paths
              </LinkButton>
            </div>
          </div>

          <div className="flex items-center justify-center gap-6 sm:gap-8">
            <div
              className="relative h-36 w-36 shrink-0 rounded-full p-[9px]"
              style={{
                background: `conic-gradient(#22d3ee 0% ${stats.exposure}%, rgba(255,255,255,0.12) ${stats.exposure}% 100%)`,
              }}
            >
              <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-secondary-950">
                <span className="text-4xl font-extrabold tracking-tight">
                  {stats.exposure}%
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-primary-200/60">
                  exposed
                </span>
              </div>
            </div>
            <div className="space-y-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-primary-200/60">
                  Average readiness
                </p>
                <p className="mt-0.5 text-xl font-bold">{stats.averageReadiness}%</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-primary-200/60">
                  Critical partners
                </p>
                <p className="mt-0.5 text-xl font-bold text-error-300">
                  {stats.critical}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-primary-200/60">
                  Evidence confidence
                </p>
                <p className="mt-0.5 text-xl font-bold text-success-300">
                  {stats.averageConfidence}%
                </p>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Partners mapped"
          value={stats.total}
          detail="Across the labelled supply network"
          icon={<UsersIcon className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          label="Quantum-vulnerable"
          value={`${stats.exposure}%`}
          detail={`${stats.exposed} partners use RSA or ECC`}
          icon={<RiskIcon className="h-5 w-5" />}
          tone="error"
        />
        <StatCard
          label="Critical readiness"
          value={stats.critical}
          detail="Below the 50% readiness threshold"
          icon={<ActivityIcon className="h-5 w-5" />}
          tone="warning"
        />
        <StatCard
          label="Evidence confidence"
          value={`${stats.averageConfidence}%`}
          detail="Weighted by quality and freshness"
          icon={<CheckCircleIcon className="h-5 w-5" />}
          tone="success"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between border-b border-secondary-100 px-5 py-4">
            <div>
              <h3 className="text-base font-bold text-secondary-900">
                Priority partners
              </h3>
              <p className="mt-0.5 text-xs text-secondary-500">
                Ranked by readiness gap, flow criticality and migration effort
              </p>
            </div>
            <Link
              to="/risk"
              className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 hover:text-primary-700"
            >
              Full ranking
              <ArrowUpRightIcon className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-secondary-100">
            {priorityPartners.map(({ partner, riskScore }) => {
              const level = riskLevelFromReadiness(partner.readiness);
              return (
                <Link
                  key={partner.id}
                  to="/risk"
                  className="flex flex-col gap-3 px-5 py-4 transition hover:bg-secondary-50 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-sm font-bold text-primary-700">
                      {partner.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-secondary-900">
                        {partner.name}
                      </p>
                      <p className="mt-0.5 text-xs text-secondary-500">
                        {PARTNER_ROLE_LABELS[partner.role]} ·{' '}
                        {CRYPTO_LABELS[partner.cryptoType]}-{partner.keySize}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-5 sm:w-[42%]">
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex justify-between text-[10px] font-semibold text-secondary-500">
                        <span>Readiness</span>
                        <span>{partner.readiness}%</span>
                      </div>
                      <ProgressBar
                        value={partner.readiness}
                        tone={
                          level === 'critical'
                            ? 'error'
                            : level === 'high'
                              ? 'warning'
                              : level === 'medium'
                                ? 'primary'
                                : 'success'
                        }
                        height="h-1.5"
                      />
                    </div>
                    <div className="w-16 text-right">
                      <p className="text-sm font-bold text-secondary-900">
                        {riskScore}
                      </p>
                      <p className="text-[10px] uppercase tracking-wide text-secondary-400">
                        risk
                      </p>
                    </div>
                    <RiskBadge level={level} />
                  </div>
                </Link>
              );
            })}
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between border-b border-secondary-100 px-5 py-4">
            <div>
              <h3 className="text-base font-bold text-secondary-900">
                PQC standards snapshot
              </h3>
              <p className="mt-0.5 text-xs text-secondary-500">
                NIST-aligned migration tracks
              </p>
            </div>
            <StandardsIcon className="h-5 w-5 text-primary-500" />
          </div>
          <div className="space-y-5 p-5">
            {[
              {
                code: 'FIPS 203',
                name: 'ML-KEM',
                use: 'Key establishment',
                adoption: 62,
              },
              {
                code: 'FIPS 204',
                name: 'ML-DSA',
                use: 'Digital signatures',
                adoption: 38,
              },
              {
                code: 'FIPS 205',
                name: 'SLH-DSA',
                use: 'Hash-based signatures',
                adoption: 21,
              },
            ].map((standard) => (
              <div key={standard.code}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-secondary-900">
                      {standard.code} · {standard.name}
                    </p>
                    <p className="text-[11px] text-secondary-500">{standard.use}</p>
                  </div>
                  <span className="text-xs font-bold text-primary-600">
                    {standard.adoption}%
                  </span>
                </div>
                <ProgressBar
                  value={standard.adoption}
                  tone="primary"
                  height="h-1.5"
                  className="mt-2"
                />
              </div>
            ))}
            <Link
              to="/standards"
              className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 hover:text-primary-700"
            >
              View standards library
              <ArrowUpRightIcon className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between border-b border-secondary-100 px-5 py-4">
            <div>
              <h3 className="text-base font-bold text-secondary-900">
                Quick actions
              </h3>
              <p className="mt-0.5 text-xs text-secondary-500">
                Continue the assessment workflow
              </p>
            </div>
          </div>
          <div className="grid gap-3 p-5 sm:grid-cols-3">
            <Link
              to="/evidence"
              className="group rounded-xl border border-secondary-200 bg-secondary-50/60 p-4 transition hover:border-primary-300 hover:bg-primary-50"
            >
              <EvidenceIcon className="h-5 w-5 text-primary-600" />
              <p className="mt-3 text-sm font-bold text-secondary-900">
                Add evidence
              </p>
              <p className="mt-1 text-xs leading-5 text-secondary-500">
                Ingest a questionnaire, certificate or public cryptography signal.
              </p>
              <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-primary-600">
                Start intake
                <ArrowUpRightIcon className="h-3 w-3" />
              </span>
            </Link>
            <Link
              to="/network"
              className="group rounded-xl border border-secondary-200 bg-secondary-50/60 p-4 transition hover:border-primary-300 hover:bg-primary-50"
            >
              <NetworkIcon className="h-5 w-5 text-primary-600" />
              <p className="mt-3 text-sm font-bold text-secondary-900">
                Map the network
              </p>
              <p className="mt-1 text-xs leading-5 text-secondary-500">
                Inspect supplier edges and downstream risk propagation paths.
              </p>
              <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-primary-600">
                Open graph
                <ArrowUpRightIcon className="h-3 w-3" />
              </span>
            </Link>
            {role === 'security' || role === 'admin' ? (
              <Link
                to="/alerts"
                className="group rounded-xl border border-secondary-200 bg-secondary-50/60 p-4 transition hover:border-primary-300 hover:bg-primary-50"
              >
                <BellIcon className="h-5 w-5 text-primary-600" />
                <p className="mt-3 text-sm font-bold text-secondary-900">
                  Configure alerts
                </p>
                <p className="mt-1 text-xs leading-5 text-secondary-500">
                  Route critical risk and low-confidence events to email or Slack.
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-primary-600">
                  Alert center
                  <ArrowUpRightIcon className="h-3 w-3" />
                </span>
              </Link>
            ) : (
              <Link
                to="/profile"
                className="group rounded-xl border border-secondary-200 bg-secondary-50/60 p-4 transition hover:border-primary-300 hover:bg-primary-50"
              >
                <UsersIcon className="h-5 w-5 text-primary-600" />
                <p className="mt-3 text-sm font-bold text-secondary-900">
                  Partner portal
                </p>
                <p className="mt-1 text-xs leading-5 text-secondary-500">
                  Submit readiness evidence and track assessment outcomes.
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-primary-600">
                  Open portal
                  <ArrowUpRightIcon className="h-3 w-3" />
                </span>
              </Link>
            )}
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between border-b border-secondary-100 px-5 py-4">
            <div>
              <h3 className="text-base font-bold text-secondary-900">
                Recent activity
              </h3>
              <p className="mt-0.5 text-xs text-secondary-500">
                Latest network events
              </p>
            </div>
            <ClockIcon className="h-5 w-5 text-secondary-400" />
          </div>
          <div className="space-y-4 p-5">
            {ACTIVITY_FEED.map((activity) => (
              <div key={activity.title} className="flex gap-3">
                <span
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${ACTIVITY_STYLES[activity.tone]}`}
                >
                  {activity.tone === 'error' ? (
                    <RiskIcon className="h-4 w-4" />
                  ) : (
                    <CheckCircleIcon className="h-4 w-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold leading-5 text-secondary-900">
                    {activity.title}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-5 text-secondary-500">
                    {activity.detail}
                  </p>
                  <p className="mt-1 text-[10px] font-medium uppercase tracking-wide text-secondary-400">
                    {activity.time}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
