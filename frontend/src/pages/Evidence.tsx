import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Badge,
  Button,
  Callout,
  Card,
  LinkButton,
  PageHeader,
  ProgressBar,
  RiskBadge,
} from '../components/ui';
import {
  ArrowUpRightIcon,
  CheckCircleIcon,
  CheckIcon,
  LockIcon,
  RefreshIcon,
  UploadIcon,
} from '../components/icons';
import {
  submitEvidence,
  type EvidenceSubmissionResult,
} from '../lib/api';
import { PARTNER_ROLE_LABELS } from '../lib/constants';
import {
  calculateRiskScore,
  confidenceFromEvidence,
  CRYPTO_LABELS,
  EVIDENCE_LABELS,
  FRESHNESS_LABELS,
  readinessFromCrypto,
  recommendationsFor,
  riskLevelFromReadiness,
} from '../lib/risk';
import type {
  AssessmentDraft,
  CryptoType,
  EvidenceFreshness,
  EvidenceType,
  PartnerRole,
  RecordLifetime,
  FlowCriticality,
} from '../types';

const STEPS = ['Partner details', 'Review & assess', 'Submitted'];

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

function makeInitialDraft(partnerName: string): AssessmentDraft {
  return {
    partnerName,
    role: 'supplier',
    cryptoType: 'rsa',
    keySize: '2048',
    evidenceType: 'questionnaire',
    evidenceFreshness: 'recent',
    flowCriticality: 'High',
    recordLifetime: '20-30 years',
    migrationDifficulty: 60,
    notes: '',
  };
}

export function EvidencePage() {
  const [searchParams] = useSearchParams();
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<AssessmentDraft>(() =>
    makeInitialDraft(searchParams.get('partner') ?? ''),
  );
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<EvidenceSubmissionResult | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const readiness = useMemo(
    () =>
      readinessFromCrypto(
        draft.cryptoType,
        draft.keySize,
        draft.evidenceType,
        draft.evidenceFreshness,
      ),
    [draft.cryptoType, draft.keySize, draft.evidenceType, draft.evidenceFreshness],
  );

  const confidence = useMemo(
    () => confidenceFromEvidence(draft.evidenceType, draft.evidenceFreshness),
    [draft.evidenceType, draft.evidenceFreshness],
  );

  const riskScore = useMemo(
    () =>
      calculateRiskScore({
        readiness,
        recordLifetime: draft.recordLifetime,
        flowCriticality: draft.flowCriticality,
        migrationDifficulty: draft.migrationDifficulty,
      }),
    [
      readiness,
      draft.recordLifetime,
      draft.flowCriticality,
      draft.migrationDifficulty,
    ],
  );

  const riskLevel = riskLevelFromReadiness(readiness);

  const recommendations = useMemo(
    () =>
      recommendationsFor({
        readiness,
        cryptoType: draft.cryptoType,
        keySize: draft.keySize,
        flowCriticality: draft.flowCriticality,
        migrationDifficulty: draft.migrationDifficulty,
      }),
    [readiness, draft.cryptoType, draft.keySize, draft.flowCriticality, draft.migrationDifficulty],
  );

  function update<K extends keyof AssessmentDraft>(
    key: K,
    value: AssessmentDraft[K],
  ) {
    setDraft((previous) => ({ ...previous, [key]: value }));
    setFormError(null);
  }

  const changeCrypto = (value: CryptoType) => {
    setDraft((previous) => ({
      ...previous,
      cryptoType: value,
      keySize: KEY_SIZES[value][0],
    }));
    setFormError(null);
  };

  const handleFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    setFiles((previous) => [
      ...previous,
      ...selected.filter(
        (file) =>
          !previous.some(
            (existing) =>
              existing.name === file.name && existing.size === file.size,
          ),
      ),
    ]);
    event.target.value = '';
  };

  const goToReview = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (draft.partnerName.trim().length < 2) {
      setFormError('Enter the partner organization name to continue.');
      return;
    }
    setFormError(null);
    setStep(2);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    const submission = await submitEvidence({ ...draft, confidence });
    setResult(submission);
    setSubmitting(false);
    setStep(3);
  };

  const resetForm = () => {
    setDraft(makeInitialDraft(''));
    setFiles([]);
    setResult(null);
    setFormError(null);
    setStep(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Evidence intake"
        title="Submit quantum readiness evidence"
        description="Capture partner cryptography details, assess readiness against NIST PQC standards, and add the result to the network graph."
        actions={
          step !== 3 ? (
            <Button variant="secondary" size="sm" onClick={resetForm}>
              <RefreshIcon className="h-4 w-4" />
              Reset form
            </Button>
          ) : (
            <LinkButton to="/network" variant="secondary" size="sm">
              View network
              <ArrowUpRightIcon className="h-4 w-4" />
            </LinkButton>
          )
        }
      />

      <Card className="p-4 sm:p-5">
        <ol className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {STEPS.map((label, index) => {
            const number = index + 1;
            const complete = step > number;
            const active = step === number;
            return (
              <li key={label} className="flex flex-1 items-center gap-3">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    complete
                      ? 'bg-success-500 text-white'
                      : active
                        ? 'bg-primary-600 text-white'
                        : 'bg-secondary-100 text-secondary-500'
                  }`}
                >
                  {complete ? <CheckIcon className="h-4 w-4" /> : number}
                </span>
                <div className="min-w-0">
                  <p
                    className={`text-xs font-bold ${
                      active || complete
                        ? 'text-secondary-900'
                        : 'text-secondary-400'
                    }`}
                  >
                    {label}
                  </p>
                  <p className="text-[10px] text-secondary-400">
                    {number === 1
                      ? 'Partner and cryptography'
                      : number === 2
                        ? 'Validate findings'
                        : 'Evidence linked'}
                  </p>
                </div>
                {number < STEPS.length ? (
                  <span
                    className={`ml-auto hidden h-px flex-1 sm:block ${
                      complete ? 'bg-success-300' : 'bg-secondary-200'
                    }`}
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          {step === 1 ? (
            <Card>
              <div className="border-b border-secondary-100 px-5 py-4 sm:px-6">
                <h2 className="text-base font-bold text-secondary-900">
                  Partner & cryptography details
                </h2>
                <p className="mt-1 text-xs leading-5 text-secondary-500">
                  Enter the data exactly as supplied by the partner. It will be
                  converted into a confidence-weighted readiness estimate.
                </p>
              </div>
              <form onSubmit={goToReview} className="space-y-6 p-5 sm:p-6">
                {formError ? (
                  <Callout tone="error" title="Missing information">
                    {formError}
                  </Callout>
                ) : null}

                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="label-field" htmlFor="partner-name">
                      Partner organization
                    </label>
                    <input
                      id="partner-name"
                      className="input-field"
                      value={draft.partnerName}
                      onChange={(event) =>
                        update('partnerName', event.target.value)
                      }
                      placeholder="e.g. GlobalSupply Corp"
                      autoComplete="organization"
                    />
                  </div>

                  <div>
                    <label className="label-field" htmlFor="partner-role">
                      Supply chain role
                    </label>
                    <select
                      id="partner-role"
                      className="input-field"
                      value={draft.role}
                      onChange={(event) =>
                        update('role', event.target.value as PartnerRole)
                      }
                    >
                      {(
                        Object.keys(PARTNER_ROLE_LABELS) as PartnerRole[]
                      ).map((role) => (
                        <option key={role} value={role}>
                          {PARTNER_ROLE_LABELS[role]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="label-field" htmlFor="crypto-type">
                      Primary cryptography
                    </label>
                    <select
                      id="crypto-type"
                      className="input-field"
                      value={draft.cryptoType}
                      onChange={(event) =>
                        changeCrypto(event.target.value as CryptoType)
                      }
                    >
                      <option value="rsa">RSA (classical)</option>
                      <option value="ecc">Elliptic curve (classical)</option>
                      <option value="hybrid">Hybrid RSA + PQC</option>
                      <option value="pqc">Post-quantum (PQC)</option>
                    </select>
                  </div>

                  <div>
                    <label className="label-field" htmlFor="key-size">
                      Key size / parameter set
                    </label>
                    <select
                      id="key-size"
                      className="input-field"
                      value={draft.keySize}
                      onChange={(event) => update('keySize', event.target.value)}
                    >
                      {KEY_SIZES[draft.cryptoType].map((size) => (
                        <option key={size} value={size}>
                          {KEY_LABELS[size] ?? size}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="label-field" htmlFor="evidence-type">
                      Evidence type
                    </label>
                    <select
                      id="evidence-type"
                      className="input-field"
                      value={draft.evidenceType}
                      onChange={(event) =>
                        update('evidenceType', event.target.value as EvidenceType)
                      }
                    >
                      {(Object.keys(EVIDENCE_LABELS) as EvidenceType[]).map(
                        (type) => (
                          <option key={type} value={type}>
                            {EVIDENCE_LABELS[type]}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="label-field" htmlFor="freshness">
                      Evidence freshness
                    </label>
                    <select
                      id="freshness"
                      className="input-field"
                      value={draft.evidenceFreshness}
                      onChange={(event) =>
                        update(
                          'evidenceFreshness',
                          event.target.value as EvidenceFreshness,
                        )
                      }
                    >
                      {(
                        Object.keys(FRESHNESS_LABELS) as EvidenceFreshness[]
                      ).map((freshness) => (
                        <option key={freshness} value={freshness}>
                          {FRESHNESS_LABELS[freshness]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="label-field" htmlFor="criticality">
                      Flow criticality
                    </label>
                    <select
                      id="criticality"
                      className="input-field"
                      value={draft.flowCriticality}
                      onChange={(event) =>
                        update(
                          'flowCriticality',
                          event.target.value as FlowCriticality,
                        )
                      }
                    >
                      {(['Critical', 'High', 'Medium', 'Low'] as FlowCriticality[]).map(
                        (level) => (
                          <option key={level} value={level}>
                            {level}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="label-field" htmlFor="lifetime">
                      Record lifetime
                    </label>
                    <select
                      id="lifetime"
                      className="input-field"
                      value={draft.recordLifetime}
                      onChange={(event) =>
                        update(
                          'recordLifetime',
                          event.target.value as RecordLifetime,
                        )
                      }
                    >
                      {(
                        [
                          '10-20 years',
                          '20-30 years',
                          '30+ years',
                        ] as RecordLifetime[]
                      ).map((lifetime) => (
                        <option key={lifetime} value={lifetime}>
                          {lifetime}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="label-field mb-0" htmlFor="migration">
                      Migration difficulty
                    </label>
                    <span className="text-xs font-bold text-primary-700">
                      {draft.migrationDifficulty}%
                    </span>
                  </div>
                  <input
                    id="migration"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={draft.migrationDifficulty}
                    onChange={(event) =>
                      update('migrationDifficulty', Number(event.target.value))
                    }
                    className="mt-3 w-full accent-primary-600"
                  />
                  <p className="help-text">
                    Effort to replace cryptography across this partner&apos;s
                    systems. Higher values increase risk priority.
                  </p>
                </div>

                <div>
                  <label className="label-field" htmlFor="notes">
                    Assessment notes <span className="font-normal text-secondary-400">(optional)</span>
                  </label>
                  <textarea
                    id="notes"
                    className="input-field min-h-[88px] resize-y"
                    value={draft.notes}
                    onChange={(event) => update('notes', event.target.value)}
                    placeholder="Scope, caveats, certificate references, or questions for the partner…"
                  />
                </div>

                <div>
                  <span className="label-field">Supporting files (optional)</span>
                  <label
                    htmlFor="evidence-files"
                    className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-secondary-300 bg-secondary-50 px-4 py-7 text-center transition hover:border-primary-300 hover:bg-primary-50/40"
                  >
                    <UploadIcon className="h-6 w-6 text-primary-500" />
                    <span className="mt-2 text-sm font-semibold text-secondary-700">
                      Click to attach evidence
                    </span>
                    <span className="mt-1 text-[11px] text-secondary-500">
                      PDF, PNG, JSON or text · metadata only in this demo
                    </span>
                    <input
                      id="evidence-files"
                      type="file"
                      multiple
                      className="sr-only"
                      onChange={handleFiles}
                    />
                  </label>
                  {files.length > 0 ? (
                    <ul className="mt-3 space-y-2">
                      {files.map((file, index) => (
                        <li
                          key={`${file.name}-${file.size}`}
                          className="flex items-center justify-between rounded-lg bg-secondary-50 px-3 py-2 text-xs"
                        >
                          <span className="truncate font-medium text-secondary-700">
                            {file.name}
                          </span>
                          <button
                            type="button"
                            className="ml-3 font-semibold text-error-600 hover:text-error-700"
                            onClick={() =>
                              setFiles((previous) =>
                                previous.filter((_, itemIndex) => itemIndex !== index),
                              )
                            }
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>

                <div className="flex items-center justify-between border-t border-secondary-100 pt-5">
                  <p className="text-[11px] text-secondary-400">
                    No account credentials are collected for partners.
                  </p>
                  <Button type="submit">
                    Review assessment
                    <ArrowUpRightIcon className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}

          {step === 2 ? (
            <Card>
              <div className="border-b border-secondary-100 px-5 py-4 sm:px-6">
                <h2 className="text-base font-bold text-secondary-900">
                  Assessment preview
                </h2>
                <p className="mt-1 text-xs leading-5 text-secondary-500">
                  Verify the evidence before writing it to the Q-READY network.
                </p>
              </div>
              <div className="space-y-6 p-5 sm:p-6">
                <div className="rounded-2xl bg-secondary-950 p-5 text-white">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-accent-300">
                        Readiness estimate
                      </p>
                      <p className="mt-1 text-4xl font-extrabold tracking-tight">
                        {readiness}
                        <span className="text-lg font-semibold text-primary-200/60">
                          /100
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-primary-200/60">
                        {riskLevel === 'critical'
                          ? 'Immediate migration planning required'
                          : riskLevel === 'high'
                            ? 'Upgrade should be scheduled this year'
                            : riskLevel === 'medium'
                              ? 'Close remaining evidence and deployment gaps'
                              : 'Well positioned — maintain evidence freshness'}
                      </p>
                    </div>
                    <div className="text-right">
                      <RiskBadge level={riskLevel} />
                      <p className="mt-2 text-[11px] text-primary-200/60">
                        Risk index <span className="font-bold text-white">{riskScore}</span>
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-accent-400 to-success-400"
                      style={{ width: `${readiness}%` }}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {[
                    ['Partner', draft.partnerName],
                    ['Role', PARTNER_ROLE_LABELS[draft.role]],
                    [
                      'Cryptography',
                      `${CRYPTO_LABELS[draft.cryptoType]} · ${draft.keySize}`,
                    ],
                    ['Evidence', EVIDENCE_LABELS[draft.evidenceType]],
                    ['Freshness', FRESHNESS_LABELS[draft.evidenceFreshness]],
                    ['Evidence confidence', `${confidence}%`],
                    ['Flow criticality', draft.flowCriticality],
                    ['Record lifetime', draft.recordLifetime],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-xl border border-secondary-200 bg-secondary-50/60 px-4 py-3"
                    >
                      <p className="text-[10px] font-bold uppercase tracking-wide text-secondary-400">
                        {label}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-secondary-900">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>

                {draft.notes ? (
                  <div>
                    <h3 className="text-sm font-bold text-secondary-900">Notes</h3>
                    <p className="mt-1 rounded-xl bg-secondary-50 px-4 py-3 text-sm leading-6 text-secondary-600">
                      {draft.notes}
                    </p>
                  </div>
                ) : null}

                {files.length > 0 ? (
                  <div>
                    <h3 className="text-sm font-bold text-secondary-900">
                      Attached files
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {files.map((file) => (
                        <Badge key={`${file.name}-${file.size}`} tone="slate">
                          {file.name}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div>
                  <h3 className="text-sm font-bold text-secondary-900">
                    Recommended actions
                  </h3>
                  <ul className="mt-3 space-y-2.5">
                    {recommendations.map((recommendation) => (
                      <li key={recommendation} className="flex gap-2.5 text-sm">
                        <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-success-500" />
                        <span className="leading-6 text-secondary-600">
                          {recommendation}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Callout tone="info" title="What happens next">
                  The partner and evidence record are sent to the FastAPI service.
                  If the API is offline, this submission is kept as a demo result
                  and the synthetic network remains fully usable.
                </Callout>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-secondary-100 pt-5">
                  <Button variant="secondary" onClick={() => setStep(1)}>
                    Back to details
                  </Button>
                  <Button onClick={() => void handleSubmit()} loading={submitting}>
                    <LockIcon className="h-4 w-4" />
                    Submit evidence
                  </Button>
                </div>
              </div>
            </Card>
          ) : null}

          {step === 3 && result ? (
            <Card className="overflow-hidden">
              <div className="bg-gradient-to-br from-success-500 to-success-600 px-6 py-10 text-center text-white">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white/20 backdrop-blur">
                  <CheckCircleIcon className="h-8 w-8" />
                </div>
                <h2 className="mt-4 text-2xl font-extrabold tracking-tight">
                  Evidence submitted
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-success-50">
                  {draft.partnerName} has been assessed and added to the readiness
                  workflow.
                </p>
                <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-[11px] font-semibold">
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  {result.mode === 'live' ? 'Stored in live API' : 'Demo submission'}
                </div>
              </div>
              <div className="space-y-6 p-5 sm:p-6">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-secondary-200 bg-secondary-50 p-4 text-center">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-secondary-400">
                      Readiness
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-secondary-900">
                      {readiness}%
                    </p>
                  </div>
                  <div className="rounded-xl border border-secondary-200 bg-secondary-50 p-4 text-center">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-secondary-400">
                      Confidence
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-secondary-900">
                      {result.confidence}%
                    </p>
                  </div>
                  <div className="rounded-xl border border-secondary-200 bg-secondary-50 p-4 text-center">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-secondary-400">
                      Risk index
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-secondary-900">
                      {riskScore}
                    </p>
                  </div>
                </div>

                <Callout
                  tone={result.mode === 'live' ? 'success' : 'warning'}
                  title={result.mode === 'live' ? 'API receipt' : 'Demo mode'}
                >
                  {result.message}
                  {result.partnerId ? (
                    <span className="mt-1 block break-all font-mono text-[11px] opacity-70">
                      Partner ID: {result.partnerId}
                    </span>
                  ) : null}
                </Callout>

                <div className="rounded-xl border border-secondary-200 p-4">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-secondary-600">
                      Readiness estimate
                    </span>
                    <span className="font-bold text-secondary-900">{readiness}%</span>
                  </div>
                  <ProgressBar
                    value={readiness}
                    tone={
                      riskLevel === 'critical'
                        ? 'error'
                        : riskLevel === 'high'
                          ? 'warning'
                          : riskLevel === 'medium'
                            ? 'primary'
                            : 'success'
                    }
                  />
                  <p className="mt-3 text-[11px] leading-5 text-secondary-500">
                    Submitted {new Date(result.submittedAt).toLocaleString()} ·{' '}
                    {CRYPTO_LABELS[draft.cryptoType]} · {draft.keySize}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-secondary-100 pt-5">
                  <Button variant="secondary" onClick={resetForm}>
                    Submit another partner
                  </Button>
                  <div className="flex gap-2">
                    <LinkButton to="/risk" variant="secondary">
                      Risk ranking
                    </LinkButton>
                    <LinkButton to="/network">
                      View network
                      <ArrowUpRightIcon className="h-4 w-4" />
                    </LinkButton>
                  </div>
                </div>
              </div>
            </Card>
          ) : null}
        </div>

        <aside className="space-y-4">
          <Card className="overflow-hidden">
            <div className="border-b border-secondary-100 px-5 py-4">
              <h3 className="text-sm font-bold text-secondary-900">
                Live assessment estimate
              </h3>
              <p className="mt-0.5 text-[11px] text-secondary-500">
                Updates as evidence is entered
              </p>
            </div>
            <div className="space-y-5 p-5">
              <div className="text-center">
                <div
                  className="relative mx-auto h-28 w-28 rounded-full p-2"
                  style={{
                    background: `conic-gradient(#2549eb 0% ${readiness}%, #e2e8f0 ${readiness}% 100%)`,
                  }}
                >
                  <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-white">
                    <span className="text-2xl font-extrabold text-secondary-900">
                      {readiness}%
                    </span>
                    <span className="text-[9px] font-bold uppercase tracking-wider text-secondary-400">
                      readiness
                    </span>
                  </div>
                </div>
                <div className="mt-3 flex justify-center">
                  <RiskBadge level={riskLevel} />
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-semibold text-secondary-500">
                    <span>Evidence confidence</span>
                    <span className="text-secondary-900">{confidence}%</span>
                  </div>
                  <ProgressBar value={confidence} tone="success" height="h-1.5" />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-semibold text-secondary-500">
                    <span>Risk index</span>
                    <span className="text-secondary-900">{riskScore}/100</span>
                  </div>
                  <ProgressBar
                    value={riskScore}
                    tone={riskScore >= 50 ? 'error' : riskScore >= 30 ? 'warning' : 'primary'}
                    height="h-1.5"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-semibold text-secondary-500">
                    <span>Migration difficulty</span>
                    <span className="text-secondary-900">
                      {draft.migrationDifficulty}%
                    </span>
                  </div>
                  <ProgressBar
                    value={draft.migrationDifficulty}
                    tone="warning"
                    height="h-1.5"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-primary-50 p-3 text-[11px] leading-5 text-primary-800">
                <p className="font-bold">How the estimate works</p>
                <p className="mt-1 text-primary-700/80">
                  Readiness is derived from the algorithm family, key size,
                  evidence type and freshness. Risk weights readiness gap,
                  record lifetime, flow criticality and migration difficulty.
                </p>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-bold text-secondary-900">
              NIST PQC references
            </h3>
            <ul className="mt-3 space-y-2.5 text-xs text-secondary-600">
              <li className="flex gap-2">
                <span className="font-bold text-primary-600">203</span>
                ML-KEM — key encapsulation
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-primary-600">204</span>
                ML-DSA — digital signatures
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-primary-600">205</span>
                SLH-DSA — stateless hash signatures
              </li>
            </ul>
            <Link
              to="/standards"
              className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-primary-600 hover:text-primary-700"
            >
              Standards library
              <ArrowUpRightIcon className="h-3.5 w-3.5" />
            </Link>
          </Card>
        </aside>
      </div>
    </div>
  );
}
