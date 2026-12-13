import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../components/AuthContext';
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
} from '../components/ui';
import {
  ArrowUpRightIcon,
  CheckCircleIcon,
  ClockIcon,
  EvidenceIcon,
  KeyIcon,
  NetworkIcon,
  StandardsIcon,
  UserIcon,
} from '../components/icons';
import { loadPartnerPortfolio, submitEvidence } from '../lib/api';
import { PARTNER_ROLE_LABELS, ROLE_META } from '../lib/constants';
import {
  calculateRiskScore,
  confidenceFromEvidence,
  CRYPTO_LABELS,
  EVIDENCE_LABELS,
  FRESHNESS_LABELS,
  readinessFromCrypto,
  riskLevelFromReadiness,
} from '../lib/risk';
import type {
  CryptoType,
  EvidenceFreshness,
  EvidenceType,
  PartnerRecord,
} from '../types';

type Tab = 'overview' | 'evidence' | 'assessments' | 'history';

const TABS: { key: Tab; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'evidence', label: 'Submit evidence' },
  { key: 'assessments', label: 'Assessments' },
  { key: 'history', label: 'Upgrade history' },
];

const KEY_SIZES: Record<CryptoType, string[]> = {
  rsa: ['1024', '2048', '3072', '4096'],
  ecc: ['256', '384', '521'],
  hybrid: ['2048+'],
  pqc: ['ML-KEM-768'],
};

const KEY_LABELS: Record<string, string> = {
  '1024': '1024-bit · vulnerable',
  '2048': '2048-bit · standard',
  '3072': '3072-bit · enhanced',
  '4096': '4096-bit · high security',
  '2048+': 'RSA + ML-KEM hybrid',
  'ML-KEM-768': 'ML-KEM-768 · FIPS 203',
};

interface EvidenceForm {
  cryptoType: CryptoType;
  keySize: string;
  evidenceType: EvidenceType;
  evidenceFreshness: EvidenceFreshness;
  notes: string;
}

export function ProfilePage() {
  const { user, role } = useAuth();
  const [tab, setTab] = useState<Tab>('overview');
  const [partners, setPartners] = useState<PartnerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<EvidenceForm>({
    cryptoType: 'rsa',
    keySize: '2048',
    evidenceType: 'questionnaire',
    evidenceFreshness: 'recent',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submissionMessage, setSubmissionMessage] = useState<{
    mode: 'live' | 'demo';
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    void loadPartnerPortfolio().then((result) => {
      if (!active) return;
      setPartners(result.partners);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const myPartner = useMemo(() => {
    if (!user) return null;
    return (
      partners.find(
        (partner) =>
          partner.name.trim().toLowerCase() ===
          user.organization.trim().toLowerCase(),
      ) ?? null
    );
  }, [partners, user]);

  const portfolioSummary = useMemo(() => {
    const total = partners.length;
    return {
      total,
      averageReadiness:
        total === 0
          ? 0
          : Math.round(
              partners.reduce((sum, partner) => sum + partner.readiness, 0) / total,
            ),
      averageConfidence:
        total === 0
          ? 0
          : Math.round(
              partners.reduce((sum, partner) => sum + partner.confidence, 0) / total,
            ),
      critical: partners.filter((partner) => partner.readiness < 50).length,
    };
  }, [partners]);

  const readiness = useMemo(
    () =>
      readinessFromCrypto(
        form.cryptoType,
        form.keySize,
        form.evidenceType,
        form.evidenceFreshness,
      ),
    [form.cryptoType, form.keySize, form.evidenceType, form.evidenceFreshness],
  );

  const confidence = useMemo(
    () => confidenceFromEvidence(form.evidenceType, form.evidenceFreshness),
    [form.evidenceType, form.evidenceFreshness],
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;
    setSubmitting(true);
    const result = await submitEvidence({
      partnerName: user.organization,
      role: 'supplier',
      cryptoType: form.cryptoType,
      keySize: form.keySize,
      evidenceType: form.evidenceType,
      evidenceFreshness: form.evidenceFreshness,
      confidence,
      notes: form.notes,
    });
    setSubmissionMessage({
      mode: result.mode,
      text: result.message,
    });
    const refreshed = await loadPartnerPortfolio();
    setPartners(refreshed.partners);
    setSubmitting(false);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={role === 'partner' ? 'Partner portal' : 'Account workspace'}
        title={user.organization}
        description={`${ROLE_META[role ?? 'partner'].label} workspace. Submit evidence, track assessments and review your quantum readiness journey.`}
        actions={
          <Badge tone="success">
            <CheckCircleIcon className="h-3.5 w-3.5" />
            Verified session
          </Badge>
        }
      />

      <Card className="p-1.5">
        <div className="flex flex-wrap gap-1">
          {TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                tab === item.key
                  ? 'bg-secondary-900 text-white shadow-sm'
                  : 'text-secondary-500 hover:bg-secondary-100 hover:text-secondary-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </Card>

      {tab === 'overview' ? (
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <Card className="overflow-hidden">
            <div className="relative overflow-hidden bg-secondary-950 p-6 text-white">
              <div className="absolute inset-0 bg-radial-fade" />
              <div className="relative flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-lg font-extrabold ring-1 ring-white/15">
                    {user.name
                      .split(' ')
                      .map((part) => part[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>
                  <div>
                    <p className="text-lg font-bold">{user.name}</p>
                    <p className="text-xs text-primary-200/70">{user.email}</p>
                    <p className="mt-1 text-[11px] text-primary-200/50">
                      {ROLE_META[role ?? 'partner'].label}
                    </p>
                  </div>
                </div>
                <Badge tone="success">Active</Badge>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-secondary-900">
                  Organization snapshot
                </h2>
                <Link
                  to="/network"
                  className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 hover:text-primary-700"
                >
                  View in network
                  <ArrowUpRightIcon className="h-3.5 w-3.5" />
                </Link>
              </div>

              {myPartner ? (
                <>
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl bg-secondary-50 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-secondary-400">
                        Readiness
                      </p>
                      <p className="mt-1 text-2xl font-extrabold text-secondary-900">
                        {myPartner.readiness}%
                      </p>
                    </div>
                    <div className="rounded-xl bg-secondary-50 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-secondary-400">
                        Confidence
                      </p>
                      <p className="mt-1 text-2xl font-extrabold text-secondary-900">
                        {myPartner.confidence}%
                      </p>
                    </div>
                    <div className="rounded-xl bg-secondary-50 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-secondary-400">
                        Risk index
                      </p>
                      <p className="mt-1 text-2xl font-extrabold text-secondary-900">
                        {calculateRiskScore(myPartner)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5">
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-semibold text-secondary-500">
                        Quantum readiness progress
                      </span>
                      <RiskBadge level={riskLevelFromReadiness(myPartner.readiness)} />
                    </div>
                    <ProgressBar
                      value={myPartner.readiness}
                      tone={
                        myPartner.readiness < 50
                          ? 'error'
                          : myPartner.readiness < 70
                            ? 'warning'
                            : myPartner.readiness < 85
                              ? 'primary'
                              : 'success'
                      }
                    />
                    <p className="mt-2 text-[11px] leading-5 text-secondary-500">
                      {myPartner.name} currently uses{' '}
                      {CRYPTO_LABELS[myPartner.cryptoType]} ({myPartner.keySize})
                      and has {PARTNER_ROLE_LABELS[myPartner.role].toLowerCase()}{' '}
                      responsibilities in the supply chain.
                    </p>
                  </div>

                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    <div className="flex items-center gap-3 rounded-xl border border-secondary-200 p-3">
                      <span className="rounded-lg bg-primary-50 p-2 text-primary-600">
                        <EvidenceIcon className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-secondary-900">
                          {EVIDENCE_LABELS[myPartner.evidenceType]}
                        </p>
                        <p className="text-[10px] text-secondary-500">
                          {FRESHNESS_LABELS[myPartner.evidenceFreshness]}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 rounded-xl border border-secondary-200 p-3">
                      <span className="rounded-lg bg-accent-50 p-2 text-accent-600">
                        <KeyIcon className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-secondary-900">
                          {myPartner.keySize}
                        </p>
                        <p className="text-[10px] text-secondary-500">
                          Primary key parameters
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="mt-4 rounded-xl border border-dashed border-secondary-300 bg-secondary-50/60 p-4">
                    <p className="text-sm font-bold text-secondary-900">
                      Network portfolio overview
                    </p>
                    <p className="mt-1 text-xs leading-5 text-secondary-500">
                      This account oversees the network rather than a single
                      partner organization. Use the network map or risk register to
                      open a specific partner profile.
                    </p>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl bg-secondary-50 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-secondary-400">
                        Partners mapped
                      </p>
                      <p className="mt-1 text-2xl font-extrabold text-secondary-900">
                        {portfolioSummary.total}
                      </p>
                    </div>
                    <div className="rounded-xl bg-secondary-50 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-secondary-400">
                        Avg. readiness
                      </p>
                      <p className="mt-1 text-2xl font-extrabold text-secondary-900">
                        {portfolioSummary.averageReadiness}%
                      </p>
                    </div>
                    <div className="rounded-xl bg-secondary-50 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-secondary-400">
                        Critical exposure
                      </p>
                      <p className="mt-1 text-2xl font-extrabold text-secondary-900">
                        {portfolioSummary.critical}
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-[11px] leading-5 text-secondary-500">
                    Average evidence confidence across the portfolio is{' '}
                    {portfolioSummary.averageConfidence}%.
                  </p>
                </>
              )}

              <div className="mt-5 flex flex-wrap gap-2 border-t border-secondary-100 pt-5">
                <Button size="sm" onClick={() => setTab('evidence')}>
                  <EvidenceIcon className="h-4 w-4" />
                  Submit new evidence
                </Button>
                <LinkButton to="/network" variant="secondary" size="sm">
                  <NetworkIcon className="h-4 w-4" />
                  Open network map
                </LinkButton>
              </div>
            </div>
          </Card>

          <div className="space-y-4">
            <Card className="p-5">
              <div className="flex items-center gap-2">
                <UserIcon className="h-5 w-5 text-primary-500" />
                <h2 className="text-base font-bold text-secondary-900">
                  Account details
                </h2>
              </div>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-3 border-b border-secondary-100 pb-3">
                  <dt className="text-secondary-500">Name</dt>
                  <dd className="text-right font-semibold text-secondary-900">
                    {user.name}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-secondary-100 pb-3">
                  <dt className="text-secondary-500">Email</dt>
                  <dd className="break-all text-right font-semibold text-secondary-900">
                    {user.email}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-secondary-100 pb-3">
                  <dt className="text-secondary-500">Role</dt>
                  <dd className="text-right font-semibold text-secondary-900">
                    {ROLE_META[role ?? 'partner'].label}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-secondary-500">Session</dt>
                  <dd className="text-right font-semibold text-success-700">
                    Demo access
                  </dd>
                </div>
              </dl>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2">
                <StandardsIcon className="h-5 w-5 text-primary-500" />
                <h2 className="text-base font-bold text-secondary-900">
                  Your standards path
                </h2>
              </div>
              <p className="mt-2 text-xs leading-6 text-secondary-500">
                Partner evidence is mapped to the three finalized NIST
                post-quantum standards.
              </p>
              <ul className="mt-3 space-y-2 text-xs">
                <li className="flex items-center gap-2 rounded-lg bg-secondary-50 px-3 py-2">
                  <Badge tone="primary">203</Badge>
                  ML-KEM for key establishment
                </li>
                <li className="flex items-center gap-2 rounded-lg bg-secondary-50 px-3 py-2">
                  <Badge tone="primary">204</Badge>
                  ML-DSA for digital signatures
                </li>
                <li className="flex items-center gap-2 rounded-lg bg-secondary-50 px-3 py-2">
                  <Badge tone="primary">205</Badge>
                  SLH-DSA for hash-based signatures
                </li>
              </ul>
              <Link
                to="/standards"
                className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-primary-600 hover:text-primary-700"
              >
                Read the standards library
                <ArrowUpRightIcon className="h-3.5 w-3.5" />
              </Link>
            </Card>
          </div>
        </div>
      ) : null}

      {tab === 'evidence' ? (
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <Card>
            <div className="border-b border-secondary-100 px-5 py-4 sm:px-6">
              <h2 className="text-base font-bold text-secondary-900">
                Submit quantum readiness evidence
              </h2>
              <p className="mt-1 text-xs leading-5 text-secondary-500">
                Your evidence is mapped to a confidence score and used to update
                your partner assessment.
              </p>
            </div>
            <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="label-field" htmlFor="profile-crypto">
                    Cryptography currently used
                  </label>
                  <select
                    id="profile-crypto"
                    className="input-field"
                    value={form.cryptoType}
                    onChange={(event) => {
                      const cryptoType = event.target.value as CryptoType;
                      setForm((previous) => ({
                        ...previous,
                        cryptoType,
                        keySize: KEY_SIZES[cryptoType][0],
                      }));
                    }}
                  >
                    <option value="rsa">RSA (classical)</option>
                    <option value="ecc">Elliptic curve (classical)</option>
                    <option value="hybrid">Hybrid RSA + PQC</option>
                    <option value="pqc">Post-quantum (PQC)</option>
                  </select>
                </div>

                <div>
                  <label className="label-field" htmlFor="profile-key">
                    Key size / parameter set
                  </label>
                  <select
                    id="profile-key"
                    className="input-field"
                    value={form.keySize}
                    onChange={(event) =>
                      setForm((previous) => ({
                        ...previous,
                        keySize: event.target.value,
                      }))
                    }
                  >
                    {KEY_SIZES[form.cryptoType].map((size) => (
                      <option key={size} value={size}>
                        {KEY_LABELS[size] ?? size}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="label-field" htmlFor="profile-evidence">
                    Evidence type
                  </label>
                  <select
                    id="profile-evidence"
                    className="input-field"
                    value={form.evidenceType}
                    onChange={(event) =>
                      setForm((previous) => ({
                        ...previous,
                        evidenceType: event.target.value as EvidenceType,
                      }))
                    }
                  >
                    {(Object.keys(EVIDENCE_LABELS) as EvidenceType[]).map((type) => (
                      <option key={type} value={type}>
                        {EVIDENCE_LABELS[type]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="label-field" htmlFor="profile-freshness">
                    Evidence freshness
                  </label>
                  <select
                    id="profile-freshness"
                    className="input-field"
                    value={form.evidenceFreshness}
                    onChange={(event) =>
                      setForm((previous) => ({
                        ...previous,
                        evidenceFreshness: event.target
                          .value as EvidenceFreshness,
                      }))
                    }
                  >
                    {(Object.keys(FRESHNESS_LABELS) as EvidenceFreshness[]).map(
                      (freshness) => (
                        <option key={freshness} value={freshness}>
                          {FRESHNESS_LABELS[freshness]}
                        </option>
                      ),
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="label-field" htmlFor="profile-notes">
                  Notes for the assessment team
                </label>
                <textarea
                  id="profile-notes"
                  className="input-field min-h-[110px] resize-y"
                  value={form.notes}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      notes: event.target.value,
                    }))
                  }
                  placeholder="Describe your migration progress, certificate scope or open questions…"
                />
              </div>

              {submissionMessage ? (
                <Callout
                  tone={submissionMessage.mode === 'live' ? 'success' : 'warning'}
                  title={
                    submissionMessage.mode === 'live'
                      ? 'Evidence received'
                      : 'Demo submission recorded'
                  }
                >
                  {submissionMessage.text}
                </Callout>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-secondary-100 pt-5">
                <p className="text-[11px] text-secondary-400">
                  Submitted evidence is visible to procurement and security teams.
                </p>
                <Button type="submit" loading={submitting}>
                  <CheckCircleIcon className="h-4 w-4" />
                  Submit evidence
                </Button>
              </div>
            </form>
          </Card>

          <Card className="h-fit">
            <div className="border-b border-secondary-100 px-5 py-4">
              <h2 className="text-base font-bold text-secondary-900">
                Evidence quality preview
              </h2>
              <p className="mt-0.5 text-xs text-secondary-500">
                Updates as you choose evidence
              </p>
            </div>
            <div className="space-y-4 p-5">
              <div className="text-center">
                <p className="text-4xl font-extrabold text-secondary-900">
                  {confidence}%
                </p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-secondary-400">
                  Confidence score
                </p>
                <div className="mx-auto mt-3 max-w-[180px]">
                  <ProgressBar value={confidence} tone="success" height="h-2" />
                </div>
              </div>
              <div className="rounded-xl bg-secondary-50 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-secondary-500">Estimated readiness</span>
                  <span className="font-bold text-secondary-900">{readiness}%</span>
                </div>
                <ProgressBar
                  value={readiness}
                  tone={readiness < 50 ? 'error' : readiness < 75 ? 'warning' : 'success'}
                  height="h-1.5"
                  className="mt-2"
                />
                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="text-secondary-500">Evidence type</span>
                  <span className="font-semibold text-secondary-900">
                    {EVIDENCE_LABELS[form.evidenceType]}
                  </span>
                </div>
              </div>
              <p className="text-[11px] leading-5 text-secondary-500">
                Certificates and recent evidence score highest. Questionnaires
                are valuable but carry less independent verification.
              </p>
            </div>
          </Card>
        </div>
      ) : null}

      {tab === 'assessments' ? (
        <div className="grid gap-4 md:grid-cols-2">
          {partners.slice(0, 4).map((partner) => {
            const level = riskLevelFromReadiness(partner.readiness);
            return (
              <Card key={partner.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-secondary-900">
                      {partner.name}
                    </h2>
                    <p className="mt-0.5 text-[11px] text-secondary-500">
                      {PARTNER_ROLE_LABELS[partner.role]} ·{' '}
                      {CRYPTO_LABELS[partner.cryptoType]}
                    </p>
                  </div>
                  <RiskBadge level={level} />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-secondary-50 p-2.5">
                    <p className="text-[9px] font-bold uppercase tracking-wide text-secondary-400">
                      Readiness
                    </p>
                    <p className="mt-0.5 text-lg font-extrabold text-secondary-900">
                      {partner.readiness}%
                    </p>
                  </div>
                  <div className="rounded-lg bg-secondary-50 p-2.5">
                    <p className="text-[9px] font-bold uppercase tracking-wide text-secondary-400">
                      Confidence
                    </p>
                    <p className="mt-0.5 text-lg font-extrabold text-secondary-900">
                      {partner.confidence}%
                    </p>
                  </div>
                </div>
                <div className="mt-3">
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
                <div className="mt-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-[10px] text-secondary-400">
                    <ClockIcon className="h-3 w-3" />
                    {FRESHNESS_LABELS[partner.evidenceFreshness]}
                  </span>
                  <Link
                    to="/network"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-primary-600 hover:text-primary-700"
                  >
                    Details
                    <ArrowUpRightIcon className="h-3 w-3" />
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      ) : null}

      {tab === 'history' ? (
        <Card>
          <div className="border-b border-secondary-100 px-5 py-4 sm:px-6">
            <h2 className="text-base font-bold text-secondary-900">
              Upgrade history
            </h2>
            <p className="mt-0.5 text-xs text-secondary-500">
              A timeline of evidence, migration and verification events
            </p>
          </div>
          <div className="p-5 sm:p-6">
            <ol className="relative space-y-6 border-l border-secondary-200 pl-6">
              {[
                {
                  title: 'PQC migration plan approved',
                  date: '2 weeks ago',
                  detail:
                    'Hybrid RSA + ML-KEM rollout approved for externally facing services.',
                  tone: 'success' as const,
                },
                {
                  title: 'Digital certificate evidence verified',
                  date: '1 month ago',
                  detail:
                    'Certificate chain checked and mapped to NIST FIPS 203 parameters.',
                  tone: 'primary' as const,
                },
                {
                  title: 'Partner questionnaire submitted',
                  date: '3 months ago',
                  detail:
                    'Initial cryptography inventory received from the partner organization.',
                  tone: 'info' as const,
                },
                {
                  title: 'Assessment baseline created',
                  date: '4 months ago',
                  detail:
                    'Readiness and confidence baselines established for network-wide comparison.',
                  tone: 'slate' as const,
                },
              ].map((event) => (
                <li key={event.title} className="relative">
                  <span
                    className={`absolute -left-[31px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full ring-4 ring-white ${
                      event.tone === 'success'
                        ? 'bg-success-500'
                        : event.tone === 'primary'
                          ? 'bg-primary-500'
                          : event.tone === 'info'
                            ? 'bg-info-500'
                            : 'bg-secondary-400'
                    }`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-secondary-900">
                      {event.title}
                    </h3>
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-secondary-400">
                      {event.date}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-6 text-secondary-500">
                    {event.detail}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
