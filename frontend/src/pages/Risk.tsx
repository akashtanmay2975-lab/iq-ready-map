import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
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
  ArrowUpRightIcon,
  CheckCircleIcon,
  PlayIcon,
  RiskIcon,
  SearchIcon,
  TrendingDownIcon,
  UsersIcon,
} from '../components/icons';
import { loadPartnerPortfolio, simulateUpgrade } from '../lib/api';
import { PARTNER_ROLE_LABELS } from '../lib/constants';
import {
  calculateRiskScore,
  CRITICALITY_WEIGHTS,
  CRYPTO_LABELS,
  LIFETIME_WEIGHTS,
  riskLevelFromReadiness,
} from '../lib/risk';
import type { PartnerRecord, RiskLevel, RiskSimulation } from '../types';

type RiskFilter = 'all' | RiskLevel;
type SortKey = 'risk' | 'readiness' | 'confidence' | 'name';

const FILTERS: { value: RiskFilter; label: string }[] = [
  { value: 'all', label: 'All partners' },
  { value: 'critical', label: 'Critical' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

const CRYPTO_TONES: Record<string, string> = {
  rsa: 'error',
  ecc: 'warning',
  hybrid: 'info',
  pqc: 'success',
};

export function RiskPage() {
  const [partners, setPartners] = useState<PartnerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [filter, setFilter] = useState<RiskFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('risk');
  const [query, setQuery] = useState('');
  const [selectedPartner, setSelectedPartner] = useState<PartnerRecord | null>(
    null,
  );
  const [simulation, setSimulation] = useState<RiskSimulation | null>(null);
  const [simulating, setSimulating] = useState(false);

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

  const enriched = useMemo(
    () =>
      partners.map((partner) => ({
        partner,
        riskScore: calculateRiskScore(partner),
        level: riskLevelFromReadiness(partner.readiness),
      })),
    [partners],
  );

  const stats = useMemo(() => {
    const total = partners.length;
    const critical = enriched.filter((item) => item.level === 'critical').length;
    const high = enriched.filter((item) => item.level === 'high').length;
    const confidence =
      total === 0
        ? 0
        : Math.round(
            partners.reduce((sum, partner) => sum + partner.confidence, 0) / total,
          );
    const averageRisk =
      total === 0
        ? 0
        : Math.round(
            enriched.reduce((sum, item) => sum + item.riskScore, 0) / total,
          );
    return { total, critical, high, confidence, averageRisk };
  }, [partners, enriched]);

  const visiblePartners = useMemo(() => {
    const term = query.trim().toLowerCase();
    return enriched
      .filter((item) => (filter === 'all' ? true : item.level === filter))
      .filter((item) =>
        term.length === 0
          ? true
          : item.partner.name.toLowerCase().includes(term) ||
            CRYPTO_LABELS[item.partner.cryptoType].toLowerCase().includes(term) ||
            PARTNER_ROLE_LABELS[item.partner.role].toLowerCase().includes(term),
      )
      .sort((a, b) => {
        if (sortKey === 'risk') return b.riskScore - a.riskScore;
        if (sortKey === 'readiness') return a.partner.readiness - b.partner.readiness;
        if (sortKey === 'confidence') return b.partner.confidence - a.partner.confidence;
        return a.partner.name.localeCompare(b.partner.name);
      });
  }, [enriched, filter, query, sortKey]);

  const runWhatIf = async (partner: PartnerRecord) => {
    setSelectedPartner(partner);
    setSimulation(null);
    setSimulating(true);
    const result = await simulateUpgrade(partner, partners);
    setSimulation(result);
    setSimulating(false);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-20 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-[520px]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Prioritization"
        title="Risk ranking & what-if analysis"
        description="Rank partners by business risk using readiness gap, record lifetime, flow criticality and migration difficulty — with evidence confidence shown alongside."
        actions={
          <>
            <Badge tone={live ? 'success' : 'warning'}>
              {live ? 'Live API values' : 'Synthetic demo network'}
            </Badge>
            <LinkButton to="/evidence" size="sm">
              <CheckCircleIcon className="h-4 w-4" />
              Add evidence
            </LinkButton>
          </>
        }
      />

      {error ? (
        <Callout tone="warning" title="Demo dataset active">
          {error}. Ranking and simulation are running against the labelled
          synthetic network.
        </Callout>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Partners assessed"
          value={stats.total}
          detail="Network-wide coverage"
          icon={<UsersIcon className="h-5 w-5" />}
        />
        <StatCard
          label="Critical risk"
          value={stats.critical}
          detail="Readiness below 50%"
          icon={<RiskIcon className="h-5 w-5" />}
          tone="error"
        />
        <StatCard
          label="High risk"
          value={stats.high}
          detail="Readiness between 50–69%"
          icon={<RiskIcon className="h-5 w-5" />}
          tone="warning"
        />
        <StatCard
          label="Average risk index"
          value={stats.averageRisk}
          detail={`${stats.confidence}% average confidence`}
          icon={<TrendingDownIcon className="h-5 w-5" />}
          tone="primary"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-secondary-100 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-bold text-secondary-900">
              Partner risk register
            </h2>
            <p className="mt-0.5 text-xs text-secondary-500">
              {visiblePartners.length} of {partners.length} partners shown
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-secondary-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search partners…"
                aria-label="Search partners"
                className="input-field h-9 w-full py-0 pl-9 text-xs sm:w-52"
              />
            </div>
            <select
              value={sortKey}
              onChange={(event) => setSortKey(event.target.value as SortKey)}
              aria-label="Sort partners"
              className="input-field h-9 w-full py-0 text-xs sm:w-auto"
            >
              <option value="risk">Sort: risk score</option>
              <option value="readiness">Sort: lowest readiness</option>
              <option value="confidence">Sort: confidence</option>
              <option value="name">Sort: name</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-secondary-100 px-4 py-3">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setFilter(item.value)}
              className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                filter === item.value
                  ? 'bg-secondary-900 text-white'
                  : 'bg-secondary-100 text-secondary-600 hover:bg-secondary-200'
              }`}
            >
              {item.label}
              {item.value === 'all' ? (
                <span className="ml-1 opacity-60">{partners.length}</span>
              ) : (
                <span className="ml-1 opacity-60">
                  {enriched.filter((entry) => entry.level === item.value).length}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-[920px] w-full border-collapse text-sm">
            <thead className="bg-secondary-50">
              <tr>
                <th className="table-head">Partner</th>
                <th className="table-head">Cryptography</th>
                <th className="table-head">Readiness</th>
                <th className="table-head">Confidence</th>
                <th className="table-head">Risk index</th>
                <th className="table-head text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-secondary-100">
              {visiblePartners.map(({ partner, riskScore, level }) => (
                <tr key={partner.id} className="transition hover:bg-secondary-50/60">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-[11px] font-extrabold text-primary-700">
                        {partner.name.slice(0, 2).toUpperCase()}
                      </span>
                      <div>
                        <p className="font-bold text-secondary-900">{partner.name}</p>
                        <p className="mt-0.5 text-[11px] text-secondary-500">
                          {PARTNER_ROLE_LABELS[partner.role]} ·{' '}
                          {partner.recordLifetime}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge
                      tone={
                        (CRYPTO_TONES[partner.cryptoType] ?? 'slate') as
                          | 'error'
                          | 'warning'
                          | 'info'
                          | 'success'
                          | 'slate'
                      }
                    >
                      {CRYPTO_LABELS[partner.cryptoType]}
                    </Badge>
                    <p className="mt-1 text-[11px] text-secondary-500">
                      {partner.keySize}
                    </p>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <div className="w-24">
                        <div className="mb-1 flex justify-between text-[10px] font-semibold text-secondary-500">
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
                      <RiskBadge level={level} />
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="font-bold text-secondary-900">
                      {partner.confidence}%
                    </span>
                    <p className="text-[10px] text-secondary-400">evidence quality</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-extrabold text-secondary-900">
                        {riskScore}
                      </span>
                      <span className="text-[10px] uppercase tracking-wide text-secondary-400">
                        / 100
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-end gap-1.5">
                      <Link
                        to={`/evidence?partner=${encodeURIComponent(partner.name)}`}
                        className="rounded-lg border border-secondary-200 px-2.5 py-1.5 text-[11px] font-bold text-secondary-700 hover:bg-secondary-50"
                      >
                        Assess
                      </Link>
                      <button
                        type="button"
                        onClick={() => void runWhatIf(partner)}
                        className="inline-flex items-center gap-1 rounded-lg bg-primary-50 px-2.5 py-1.5 text-[11px] font-bold text-primary-700 hover:bg-primary-100"
                      >
                        <PlayIcon className="h-3 w-3" />
                        Simulate
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {visiblePartners.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-secondary-900">
              No partners match this filter
            </p>
            <p className="mt-1 text-xs text-secondary-500">
              Clear the search or choose another risk level.
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-4"
              onClick={() => {
                setFilter('all');
                setQuery('');
              }}
            >
              Reset filters
            </Button>
          </div>
        ) : null}
      </Card>

      {selectedPartner ? (
        <Card className="border-primary-200">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-secondary-100 px-5 py-4">
            <div>
              <h2 className="text-base font-bold text-secondary-900">
                What-if upgrade · {selectedPartner.name}
              </h2>
              <p className="mt-0.5 text-xs text-secondary-500">
                Simulate moving this partner to full PQC readiness
              </p>
            </div>
            <div className="flex items-center gap-2">
              <RiskBadge level={riskLevelFromReadiness(selectedPartner.readiness)} />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectedPartner(null);
                  setSimulation(null);
                }}
              >
                Close
              </Button>
            </div>
          </div>
          <div className="grid gap-5 p-5 md:grid-cols-[1fr_1.4fr]">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-secondary-400">
                Current posture
              </p>
              <div className="mt-2 space-y-3 rounded-xl border border-secondary-200 p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-secondary-500">Readiness</span>
                  <span className="font-bold text-secondary-900">
                    {selectedPartner.readiness}%
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-secondary-500">Risk index</span>
                  <span className="font-bold text-secondary-900">
                    {calculateRiskScore(selectedPartner)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-secondary-500">Migration effort</span>
                  <span className="font-bold text-secondary-900">
                    {selectedPartner.migrationDifficulty}%
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-secondary-500">Flow criticality</span>
                  <span className="font-bold text-secondary-900">
                    {selectedPartner.flowCriticality}
                  </span>
                </div>
              </div>
            </div>

            <div>
              {simulating ? (
                <div className="flex h-full items-center justify-center rounded-xl bg-secondary-50 p-8 text-sm text-secondary-500">
                  <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
                  Running what-if simulation…
                </div>
              ) : simulation ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-xl bg-secondary-50 p-3 text-center">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-secondary-400">
                        Current
                      </p>
                      <p className="mt-1 text-2xl font-extrabold text-secondary-900">
                        {simulation.currentScore}
                      </p>
                    </div>
                    <div className="rounded-xl bg-success-50 p-3 text-center">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-success-600">
                        Projected
                      </p>
                      <p className="mt-1 text-2xl font-extrabold text-success-700">
                        {simulation.projectedScore}
                      </p>
                    </div>
                    <div className="rounded-xl bg-primary-50 p-3 text-center">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-primary-500">
                        Reduction
                      </p>
                      <p className="mt-1 text-2xl font-extrabold text-primary-700">
                        {simulation.reduction}%
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl border border-success-200 bg-success-50 p-4">
                    <p className="flex items-center gap-2 text-xs font-bold text-success-800">
                      <TrendingDownIcon className="h-4 w-4" />
                      Projected outcome
                      <Badge
                        tone={simulation.source === 'api' ? 'success' : 'slate'}
                        className="ml-auto"
                      >
                        {simulation.source === 'api' ? 'NetworkX API' : 'Local model'}
                      </Badge>
                    </p>
                    <p className="mt-2 text-xs leading-6 text-success-800/80">
                      {simulation.message}
                    </p>
                    {simulation.affectedPartners.length > 0 ? (
                      <p className="mt-2 text-[11px] font-medium text-secondary-600">
                        Downstream: {simulation.affectedPartners.join(', ')}
                      </p>
                    ) : null}
                  </div>
                  <LinkButton
                    to={`/evidence?partner=${encodeURIComponent(selectedPartner.name)}`}
                    size="sm"
                    className="w-full"
                  >
                    Start upgrade evidence
                    <ArrowUpRightIcon className="h-3.5 w-3.5" />
                  </LinkButton>
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center rounded-xl bg-secondary-50 p-8 text-center">
                  <PlayIcon className="h-6 w-6 text-primary-500" />
                  <p className="mt-2 text-sm font-semibold text-secondary-900">
                    Ready to simulate
                  </p>
                  <p className="mt-1 text-xs text-secondary-500">
                    Project the partner&apos;s risk after a full PQC upgrade.
                  </p>
                  <Button
                    size="sm"
                    className="mt-3"
                    onClick={() => void runWhatIf(selectedPartner)}
                  >
                    Run simulation
                  </Button>
                </div>
              )}
            </div>
          </div>
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        <div className="grid gap-0 lg:grid-cols-[1.4fr_1fr]">
          <div className="p-5 sm:p-6">
            <h2 className="text-base font-bold text-secondary-900">
              How the risk index works
            </h2>
            <p className="mt-1 text-sm leading-6 text-secondary-500">
              The Q-READY MAP risk index is normalized to 0–100 so partners can be
              compared on business impact rather than cryptography alone.
            </p>
            <div className="mt-4 rounded-xl bg-secondary-950 p-4 font-mono text-[11px] leading-6 text-accent-200 sm:text-xs">
              risk = (100 − readiness) × record lifetime × flow criticality ×
              migration difficulty
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-secondary-200 p-3">
                <p className="font-bold text-secondary-800">Record lifetime</p>
                <p className="mt-1 text-secondary-500">
                  {Object.entries(LIFETIME_WEIGHTS)
                    .map(([key, value]) => `${key}: ${value}`)
                    .join(' · ')}
                </p>
              </div>
              <div className="rounded-xl border border-secondary-200 p-3">
                <p className="font-bold text-secondary-800">Flow criticality</p>
                <p className="mt-1 text-secondary-500">
                  {Object.entries(CRITICALITY_WEIGHTS)
                    .map(([key, value]) => `${key}: ${value}`)
                    .join(' · ')}
                </p>
              </div>
            </div>
          </div>
          <div className="flex flex-col justify-center border-t border-secondary-100 bg-primary-50/50 p-5 sm:p-6 lg:border-l lg:border-t-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary-500">
              Decision guidance
            </p>
            <h3 className="mt-1.5 text-lg font-bold text-primary-900">
              Upgrade the exposure, not just the score.
            </h3>
            <p className="mt-2 text-xs leading-6 text-primary-800/70">
              A partner with a moderate risk index can still unlock a wide
              downstream exposure path. Use the network map to check fan-out
              before sequencing migration work.
            </p>
            <LinkButton to="/network" variant="secondary" size="sm" className="mt-4 w-fit">
              Inspect network paths
              <ArrowUpRightIcon className="h-3.5 w-3.5" />
            </LinkButton>
          </div>
        </div>
      </Card>
    </div>
  );
}
