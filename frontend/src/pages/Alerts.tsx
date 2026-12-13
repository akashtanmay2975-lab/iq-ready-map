import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  Callout,
  Card,
  PageHeader,
  ProgressBar,
  RiskBadge,
  Skeleton,
} from '../components/ui';
import {
  BellIcon,
  CheckCircleIcon,
  InfoIcon,
  MailIcon,
  RiskIcon,
  SlackIcon,
} from '../components/icons';
import { loadPartnerPortfolio, sendPartnerAlert } from '../lib/api';
import { PARTNER_ROLE_LABELS } from '../lib/constants';
import { CRYPTO_LABELS, riskLevelFromReadiness } from '../lib/risk';
import type { PartnerRecord } from '../types';

const ALERT_TYPES = [
  {
    value: 'risk_critical',
    label: 'Critical quantum risk',
    description: 'Immediate PQC upgrade required',
  },
  {
    value: 'upgrade_recommended',
    label: 'Upgrade recommended',
    description: 'Plan migration for an exposed partner',
  },
  {
    value: 'confidence_low',
    label: 'Low evidence confidence',
    description: 'Request fresher or stronger evidence',
  },
] as const;

type AlertResult = Awaited<ReturnType<typeof sendPartnerAlert>>;

export function AlertsPage() {
  const [partners, setPartners] = useState<PartnerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [partnerId, setPartnerId] = useState('');
  const [alertType, setAlertType] = useState<string>('risk_critical');
  const [emails, setEmails] = useState('security@northwind.example');
  const [slack, setSlack] = useState('https://hooks.slack.com/services/demo');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<AlertResult | null>(null);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    let active = true;
    void loadPartnerPortfolio().then((portfolio) => {
      if (!active) return;
      setPartners(portfolio.partners);
      setPartnerId(portfolio.partners[0]?.id ?? '');
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const selectedPartner = useMemo(
    () => partners.find((partner) => partner.id === partnerId) ?? null,
    [partners, partnerId],
  );

  const triggeredRules = useMemo(() => {
    if (!selectedPartner) return [];
    const rules: { label: string; tone: 'error' | 'warning' | 'info' }[] = [];
    if (selectedPartner.readiness < 50) {
      rules.push({ label: 'Critical risk threshold reached', tone: 'error' });
    } else if (selectedPartner.readiness < 70) {
      rules.push({ label: 'Upgrade recommended this year', tone: 'warning' });
    }
    if (selectedPartner.confidence < 50) {
      rules.push({ label: 'Evidence confidence below 50%', tone: 'warning' });
    }
    if (
      selectedPartner.cryptoType === 'rsa' ||
      selectedPartner.cryptoType === 'ecc'
    ) {
      rules.push({ label: 'Quantum-vulnerable algorithm in use', tone: 'info' });
    }
    if (rules.length === 0) {
      rules.push({ label: 'No alert threshold currently triggered', tone: 'info' });
    }
    return rules;
  }, [selectedPartner]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedPartner) {
      setFormError('Select a partner to notify about.');
      return;
    }
    const recipients = emails
      .split(',')
      .map((email) => email.trim())
      .filter(Boolean);
    if (recipients.length === 0 && slack.trim().length === 0) {
      setFormError('Add at least one email recipient or a Slack webhook.');
      return;
    }
    setFormError('');
    setSending(true);
    const dispatch = await sendPartnerAlert({
      partner: selectedPartner,
      alertType,
      emails: recipients,
      slackWebhook: slack.trim(),
    });
    setResult(dispatch);
    setSending(false);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-20 w-full" />
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <Skeleton className="h-[480px]" />
          <Skeleton className="h-[480px]" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Alert center"
        title="Route risk events to the right team"
        description="Configure email and Slack notifications for critical quantum risk, recommended upgrades and low-confidence assessments."
        actions={
          <Badge tone="primary">
            <BellIcon className="h-3.5 w-3.5" />
            Security & admin only
          </Badge>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <div className="border-b border-secondary-100 px-5 py-4 sm:px-6">
            <h2 className="text-base font-bold text-secondary-900">
              Send a notification
            </h2>
            <p className="mt-0.5 text-xs text-secondary-500">
              The FastAPI alert endpoint dispatches email and Slack payloads. In
              demo mode the dispatch is simulated and visible here.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
            {formError ? (
              <Callout tone="error" title="Cannot send alert">
                {formError}
              </Callout>
            ) : null}

            <div>
              <label className="label-field" htmlFor="alert-partner">
                Partner
              </label>
              <select
                id="alert-partner"
                className="input-field"
                value={partnerId}
                onChange={(event) => {
                  setPartnerId(event.target.value);
                  setResult(null);
                }}
              >
                {partners.map((partner) => (
                  <option key={partner.id} value={partner.id}>
                    {partner.name} · {PARTNER_ROLE_LABELS[partner.role]}
                  </option>
                ))}
              </select>
              {selectedPartner ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <RiskBadge
                    level={riskLevelFromReadiness(selectedPartner.readiness)}
                  />
                  <Badge tone="slate">
                    {CRYPTO_LABELS[selectedPartner.cryptoType]} ·{' '}
                    {selectedPartner.keySize}
                  </Badge>
                  <span className="text-[11px] text-secondary-500">
                    {selectedPartner.readiness}% ready ·{' '}
                    {selectedPartner.confidence}% confidence
                  </span>
                </div>
              ) : null}
            </div>

            <div>
              <span className="label-field">Alert type</span>
              <div className="grid gap-2 sm:grid-cols-3">
                {ALERT_TYPES.map((type) => (
                  <button
                    key={type.value}
                    type="button"
                    onClick={() => {
                      setAlertType(type.value);
                      setResult(null);
                    }}
                    className={`rounded-xl border p-3 text-left transition ${
                      alertType === type.value
                        ? 'border-primary-400 bg-primary-50 ring-2 ring-primary-100'
                        : 'border-secondary-200 bg-white hover:border-primary-200'
                    }`}
                  >
                    <p className="text-[11px] font-bold text-secondary-900">
                      {type.label}
                    </p>
                    <p className="mt-1 text-[10px] leading-4 text-secondary-500">
                      {type.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="label-field" htmlFor="alert-emails">
                <span className="inline-flex items-center gap-1.5">
                  <MailIcon className="h-4 w-4 text-secondary-400" />
                  Email recipients
                </span>
              </label>
              <input
                id="alert-emails"
                className="input-field"
                value={emails}
                onChange={(event) => setEmails(event.target.value)}
                placeholder="security@company.com, procurement@company.com"
              />
              <p className="help-text">Separate multiple addresses with commas.</p>
            </div>

            <div>
              <label className="label-field" htmlFor="alert-slack">
                <span className="inline-flex items-center gap-1.5">
                  <SlackIcon className="h-4 w-4 text-secondary-400" />
                  Slack webhook
                </span>
              </label>
              <input
                id="alert-slack"
                className="input-field font-mono text-xs"
                value={slack}
                onChange={(event) => setSlack(event.target.value)}
                placeholder="https://hooks.slack.com/services/…"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-secondary-100 pt-5">
              <p className="text-[11px] text-secondary-400">
                No outbound email is sent from the public demo environment.
              </p>
              <Button type="submit" loading={sending}>
                <BellIcon className="h-4 w-4" />
                Dispatch alert
              </Button>
            </div>
          </form>

          {result ? (
            <div className="border-t border-secondary-100 p-5 sm:p-6">
              <Callout
                tone={result.mode === 'live' ? 'success' : 'warning'}
                title={
                  result.mode === 'live'
                    ? 'Alert dispatched by the API'
                    : 'Alert simulated in demo mode'
                }
              >
                {result.message}
              </Callout>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {Object.entries(result.details).map(([key, value]) => (
                  <div
                    key={key}
                    className="rounded-lg border border-secondary-200 bg-secondary-50 px-3 py-2"
                  >
                    <p className="text-[9px] font-bold uppercase tracking-wide text-secondary-400">
                      {key.replace(/_/g, ' ')}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] font-semibold text-secondary-800">
                      {String(value)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </Card>

        <div className="space-y-4">
          <Card>
            <div className="border-b border-secondary-100 px-5 py-4">
              <h2 className="text-base font-bold text-secondary-900">
                Trigger preview
              </h2>
              <p className="mt-0.5 text-xs text-secondary-500">
                Rules currently firing for {selectedPartner?.name ?? 'the partner'}
              </p>
            </div>
            <div className="space-y-2.5 p-5">
              {triggeredRules.map((rule) => (
                <div
                  key={rule.label}
                  className="flex items-center gap-2.5 rounded-xl border border-secondary-200 px-3 py-2.5"
                >
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      rule.tone === 'error'
                        ? 'bg-error-500'
                        : rule.tone === 'warning'
                          ? 'bg-warning-500'
                          : 'bg-info-500'
                    }`}
                  />
                  <p className="text-xs font-medium text-secondary-700">
                    {rule.label}
                  </p>
                </div>
              ))}

              {selectedPartner ? (
                <div className="mt-4 space-y-3 border-t border-secondary-100 pt-4">
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] font-semibold text-secondary-500">
                      <span>Readiness</span>
                      <span>{selectedPartner.readiness}%</span>
                    </div>
                    <ProgressBar
                      value={selectedPartner.readiness}
                      tone={
                        selectedPartner.readiness < 50
                          ? 'error'
                          : selectedPartner.readiness < 70
                            ? 'warning'
                            : 'success'
                      }
                      height="h-1.5"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] font-semibold text-secondary-500">
                      <span>Evidence confidence</span>
                      <span>{selectedPartner.confidence}%</span>
                    </div>
                    <ProgressBar
                      value={selectedPartner.confidence}
                      tone={selectedPartner.confidence < 50 ? 'warning' : 'success'}
                      height="h-1.5"
                    />
                  </div>
                </div>
              ) : null}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2">
              <InfoIcon className="h-5 w-5 text-primary-500" />
              <h2 className="text-base font-bold text-secondary-900">
                How alerts work
              </h2>
            </div>
            <ul className="mt-3 space-y-3 text-xs leading-5 text-secondary-600">
              <li className="flex gap-2">
                <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-success-500" />
                Risk and confidence thresholds are evaluated against live partner
                records.
              </li>
              <li className="flex gap-2">
                <RiskIcon className="mt-0.5 h-4 w-4 shrink-0 text-warning-500" />
                Critical alerts include cryptography, readiness and recommended
                NIST action.
              </li>
              <li className="flex gap-2">
                <MailIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary-500" />
                Email uses the alert endpoint; Slack receives a formatted
                attachment.
              </li>
            </ul>
            <p className="mt-4 rounded-xl bg-secondary-50 p-3 text-[11px] leading-5 text-secondary-500">
              Production deployment would connect this endpoint to SES/SendGrid and
              a Slack app with scoped webhooks.
              <Link
                to="/standards"
                className="ml-1 font-bold text-primary-600 hover:text-primary-700"
              >
                Standards reference
              </Link>
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
