import { DEMO_PARTNERS } from '../data/demo';
import type {
  CryptoType,
  EvidenceFreshness,
  EvidenceType,
  NetworkData,
  PartnerRecord,
  PartnerRole,
  PortfolioResult,
  RiskSimulation,
  Role,
} from '../types';
import { buildNetwork, simulateUpgradeLocally } from './network';
import { readinessFromCrypto } from './risk';

const RAW_API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api';
export const API_BASE = RAW_API_BASE.replace(/\/$/, '');

export class ApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 7000);

  try {
    const headers = new Headers(init?.headers);
    headers.set('Accept', 'application/json');
    if (init?.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    });

    if (!response.ok) {
      let detail = '';
      try {
        detail = await response.text();
      } catch {
        // no-op
      }
      throw new ApiError(
        detail || `Request failed with status ${response.status}`,
        response.status,
      );
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('The API request timed out');
    }
    throw new ApiError(
      error instanceof Error ? error.message : 'Unable to reach the API',
    );
  } finally {
    window.clearTimeout(timeout);
  }
}

interface BackendPartner {
  id: string;
  name: string;
  role: string;
  cryptography_type: string;
  key_size: string;
  confidence_score: number;
  readiness_score: number;
  evidence_type: string;
  evidence_freshness: string;
}

interface BackendEvidence {
  id: string;
  partner_id: string;
  confidence: number;
}

interface BackendRiskPropagation {
  source_partner: string;
  downstream_partners_affected: number;
  affected_partners: Record<
    string,
    { partner_name: string; cryptography: string; readiness: number }
  >;
  message: string;
}

export interface HealthResponse {
  status: string;
  service: string;
}

const VALID_ROLES: PartnerRole[] = [
  'supplier',
  'carrier',
  'customs',
  'manufacturer',
];

function normalizePartnerRole(role: string): PartnerRole {
  const normalized = role.toLowerCase() as PartnerRole;
  return VALID_ROLES.includes(normalized) ? normalized : 'supplier';
}

function normalizeUserRole(role: string): Role {
  return ['procurement', 'security', 'admin', 'partner'].includes(role)
    ? (role as Role)
    : 'partner';
}

export { normalizeUserRole };

function normalizeCryptoType(value: string): CryptoType {
  const normalized = value.toLowerCase();
  if (normalized.includes('hybrid')) return 'hybrid';
  if (normalized.includes('pqc') || normalized.includes('ml-kem')) return 'pqc';
  if (normalized.includes('ecc') || normalized.includes('p-256')) return 'ecc';
  return 'rsa';
}

function normalizeEvidenceType(value: string): EvidenceType {
  if (value === 'certificate' || value === 'signal' || value === 'upload') {
    return value;
  }
  return 'questionnaire';
}

function normalizeFreshness(value: string): EvidenceFreshness {
  if (
    value === 'recent' ||
    value === 'moderate' ||
    value === 'old' ||
    value === 'unknown'
  ) {
    return value;
  }
  return 'unknown';
}

function toPartnerRecord(remote: BackendPartner, index: number): PartnerRecord {
  const cryptoType = normalizeCryptoType(remote.cryptography_type);
  const evidenceType = normalizeEvidenceType(remote.evidence_type);
  const evidenceFreshness = normalizeFreshness(remote.evidence_freshness);
  const rawReadiness = Number.isFinite(remote.readiness_score)
    ? remote.readiness_score
    : 0;
  const readiness = Math.round(
    rawReadiness > 0
      ? rawReadiness
      : readinessFromCrypto(
          cryptoType,
          remote.key_size || '2048',
          evidenceType,
          evidenceFreshness,
        ),
  );
  const confidence = Math.round(
    Number.isFinite(remote.confidence_score) ? remote.confidence_score : 0,
  );

  return {
    id: `remote-${index}-${remote.id}`,
    remoteId: remote.id,
    name: remote.name,
    role: normalizePartnerRole(remote.role),
    cryptoType,
    keySize: remote.key_size || '2048',
    readiness,
    confidence,
    evidenceType,
    evidenceFreshness,
    flowCriticality:
      readiness < 50 ? 'Critical' : readiness < 75 ? 'High' : 'Medium',
    migrationDifficulty: readiness < 50 ? 70 : readiness < 75 ? 55 : 40,
    recordLifetime: '20-30 years',
    status: readiness < 50 ? 'at-risk' : 'pending',
  };
}

export async function loadPartnerPortfolio(): Promise<PortfolioResult> {
  try {
    const remote = await request<BackendPartner[]>('/v1/partners/');
    if (!Array.isArray(remote)) {
      return { partners: DEMO_PARTNERS, live: false, error: 'Unexpected API response' };
    }

    return {
      partners: mergeRecords(remote),
      live: remote.length > 0,
    };
  } catch (error) {
    return {
      partners: DEMO_PARTNERS,
      live: false,
      error: error instanceof Error ? error.message : 'API unavailable',
    };
  }
}

function mergeRecords(remote: BackendPartner[]): PartnerRecord[] {
  const remoteRecords = remote.map(toPartnerRecord);
  if (remoteRecords.length === 0) return DEMO_PARTNERS;

  return DEMO_PARTNERS.map((demoPartner) => {
    const match = remote.find(
      (candidate) =>
        candidate.name.trim().toLowerCase() === demoPartner.name.toLowerCase(),
    );
    if (!match) return demoPartner;
    const mapped = remoteRecords.find((record) => record.remoteId === match.id);
    return mapped
      ? {
          ...demoPartner,
          readiness: mapped.readiness,
          confidence: mapped.confidence,
          id: demoPartner.id,
          remoteId: match.id,
        }
      : demoPartner;
  }).concat(
    remoteRecords.filter(
      (record) =>
        !DEMO_PARTNERS.some(
          (demoPartner) =>
            demoPartner.name.toLowerCase() === record.name.toLowerCase(),
        ),
    ),
  );
}

export async function loadNetwork(): Promise<{
  network: NetworkData;
  live: boolean;
  error?: string;
}> {
  const portfolio = await loadPartnerPortfolio();
  return {
    network: buildNetwork(portfolio.partners),
    live: portfolio.live,
    error: portfolio.error,
  };
}

export async function simulateUpgrade(
  partner: PartnerRecord,
  partners: PartnerRecord[],
): Promise<RiskSimulation> {
  const local = simulateUpgradeLocally(partner, partners, buildNetwork(partners).edges);

  if (!partner.remoteId) return local;

  try {
    const response = await request<BackendRiskPropagation>(
      `/v1/networkx/risk-propagation/${encodeURIComponent(partner.remoteId)}/`,
    );
    const affectedPartners = Object.values(response.affected_partners ?? {}).map(
      (entry) => entry.partner_name,
    );
    return {
      ...local,
      source: 'api',
      affectedPartners:
        affectedPartners.length > 0 ? affectedPartners : local.affectedPartners,
      message: response.message || local.message,
    };
  } catch {
    return local;
  }
}

export interface EvidenceSubmissionResult {
  partnerId: string | null;
  remotePartnerId: string | null;
  mode: 'live' | 'demo';
  confidence: number;
  submittedAt: string;
  message: string;
}

export async function submitEvidence(params: {
  partnerName: string;
  role: PartnerRole;
  cryptoType: CryptoType;
  keySize: string;
  evidenceType: EvidenceType;
  evidenceFreshness: EvidenceFreshness;
  confidence: number;
  notes: string;
}): Promise<EvidenceSubmissionResult> {
  const submittedAt = new Date().toISOString();
  const cryptoLabel =
    params.cryptoType === 'pqc'
      ? 'PQC-ML-KEM'
      : params.cryptoType === 'hybrid'
        ? 'Hybrid-RSA/PQC'
        : params.cryptoType === 'ecc'
          ? `ECC-P${params.keySize}`
          : `RSA-${params.keySize}`;

  try {
    const partner = await request<BackendPartner>('/v1/partners/', {
      method: 'POST',
      body: JSON.stringify({
        name: params.partnerName,
        role: params.role,
        cryptography_type: cryptoLabel,
        key_size: params.keySize,
        evidence_type: params.evidenceType,
        evidence_freshness: params.evidenceFreshness,
        confidence_score: params.confidence,
      }),
    });

    const evidence = await request<BackendEvidence>('/v1/evidence/', {
      method: 'POST',
      body: JSON.stringify({
        partner_id: partner.id,
        questionnaire_data: {
          questionnaire_submitted: true,
          certificate_uploaded: params.evidenceType === 'certificate',
          public_signal_detected: params.evidenceType === 'signal',
          evidence_freshness: params.evidenceFreshness,
          cryptography_type: params.cryptoType,
          key_size: params.keySize,
          notes: params.notes,
        },
      }),
    });

    return {
      partnerId: partner.id,
      remotePartnerId: partner.id,
      mode: 'live',
      confidence: Math.round(evidence.confidence || params.confidence),
      submittedAt,
      message: 'Evidence stored by the Q-READY API and linked to the network graph.',
    };
  } catch (error) {
    return {
      partnerId: null,
      remotePartnerId: null,
      mode: 'demo',
      confidence: params.confidence,
      submittedAt,
      message: `Saved as a demo submission — the API is unavailable (${
        error instanceof Error ? error.message : 'connection failed'
      }).`,
    };
  }
}

export async function sendPartnerAlert(params: {
  partner: PartnerRecord;
  alertType: string;
  emails: string[];
  slackWebhook: string;
}): Promise<{ mode: 'live' | 'demo'; details: Record<string, unknown>; message: string }> {
  if (params.partner.remoteId) {
    try {
      const details = await request<Record<string, unknown>>('/v1/alerts/send/', {
        method: 'POST',
        body: JSON.stringify({
          partner_id: params.partner.remoteId,
          alert_type: params.alertType,
          recipient_emails: params.emails,
          recipient_slack_webhook: params.slackWebhook,
        }),
      });
      return {
        mode: 'live',
        details,
        message: 'Alert dispatched through the Q-READY API.',
      };
    } catch (error) {
      return {
        mode: 'demo',
        details: {
          email: params.emails.length > 0 ? 'simulated' : 'skipped',
          slack: params.slackWebhook ? 'simulated' : 'skipped',
          alert_type: params.alertType,
          partner: params.partner.name,
        },
        message: `Alert simulated in demo mode (${
          error instanceof Error ? error.message : 'API unavailable'
        }).`,
      };
    }
  }

  return {
    mode: 'demo',
    details: {
      email: params.emails.length > 0 ? 'simulated' : 'skipped',
      slack: params.slackWebhook ? 'simulated' : 'skipped',
      alert_type: params.alertType,
      partner: params.partner.name,
    },
    message: 'Demo alert prepared. Add the partner through the API to dispatch live alerts.',
  };
}

export const api = {
  health: () => request<HealthResponse>('/health'),
  listPartners: () => request<BackendPartner[]>('/v1/partners/'),
  riskPropagation: (partnerId: string) =>
    request<BackendRiskPropagation>(
      `/v1/networkx/risk-propagation/${encodeURIComponent(partnerId)}/`,
    ),
};

export { normalizePartnerRole, toPartnerRecord };
