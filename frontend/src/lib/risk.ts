import type {
  CryptoType,
  EvidenceFreshness,
  EvidenceType,
  FlowCriticality,
  PartnerRecord,
  RecordLifetime,
  RiskLevel,
} from '../types';

export const RISK_LEVEL_META: Record<
  RiskLevel,
  { label: string; badge: string; bar: string; dot: string; text: string }
> = {
  critical: {
    label: 'Critical',
    badge: 'bg-error-50 text-error-700 ring-error-200',
    bar: 'bg-error-500',
    dot: 'bg-error-500',
    text: 'text-error-700',
  },
  high: {
    label: 'High',
    badge: 'bg-warning-50 text-warning-700 ring-warning-200',
    bar: 'bg-warning-500',
    dot: 'bg-warning-500',
    text: 'text-warning-700',
  },
  medium: {
    label: 'Medium',
    badge: 'bg-info-50 text-info-700 ring-info-200',
    bar: 'bg-info-500',
    dot: 'bg-info-500',
    text: 'text-info-700',
  },
  low: {
    label: 'Low',
    badge: 'bg-success-50 text-success-700 ring-success-200',
    bar: 'bg-success-500',
    dot: 'bg-success-500',
    text: 'text-success-700',
  },
};

export const CRYPTO_LABELS: Record<CryptoType, string> = {
  rsa: 'RSA',
  ecc: 'ECC',
  hybrid: 'Hybrid PQC',
  pqc: 'Post-quantum',
};

export const EVIDENCE_LABELS: Record<EvidenceType, string> = {
  questionnaire: 'Partner questionnaire',
  certificate: 'Digital certificate',
  signal: 'Public cryptography signal',
  upload: 'Custom evidence file',
};

export const FRESHNESS_LABELS: Record<EvidenceFreshness, string> = {
  recent: 'Within 3 months',
  moderate: 'Within 6 months',
  old: 'Within 1 year',
  unknown: 'Unknown',
};

export const LIFETIME_WEIGHTS: Record<RecordLifetime, number> = {
  '10-20 years': 20,
  '20-30 years': 25,
  '30+ years': 30,
};

export const CRITICALITY_WEIGHTS: Record<FlowCriticality, number> = {
  Critical: 10,
  High: 8,
  Medium: 5,
  Low: 2,
};

export function clamp(value: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Normalized 0–100 Q-READY MAP risk index.
 * Risk = readiness gap × record lifetime × flow criticality × migration difficulty.
 */
export function calculateRiskScore(
  partner: Pick<
    PartnerRecord,
    'readiness' | 'recordLifetime' | 'flowCriticality' | 'migrationDifficulty'
  >,
): number {
  const gap = clamp(100 - partner.readiness, 0, 100);
  const lifetime = LIFETIME_WEIGHTS[partner.recordLifetime] ?? 20;
  const criticality = CRITICALITY_WEIGHTS[partner.flowCriticality] ?? 5;
  const migration = clamp(partner.migrationDifficulty, 0, 100);

  return Math.round(
    (gap / 100) * (lifetime / 30) * (criticality / 10) * (migration / 100) * 100,
  );
}

export function riskLevelFromReadiness(readiness: number): RiskLevel {
  if (readiness < 50) return 'critical';
  if (readiness < 70) return 'high';
  if (readiness < 85) return 'medium';
  return 'low';
}

export function readinessFromCrypto(
  cryptoType: CryptoType,
  keySize: string,
  evidenceType: EvidenceType,
  freshness: EvidenceFreshness,
): number {
  const base: Record<CryptoType, number> = {
    rsa: 30,
    ecc: 46,
    hybrid: 74,
    pqc: 91,
  };

  let score = base[cryptoType];

  if (cryptoType === 'rsa') {
    if (keySize === '1024') score -= 12;
    if (keySize === '3072') score += 3;
    if (keySize === '4096') score += 5;
  }

  const evidenceBonus: Record<EvidenceType, number> = {
    questionnaire: 0,
    certificate: 5,
    signal: 3,
    upload: 2,
  };
  score += evidenceBonus[evidenceType];

  const freshnessBonus: Record<EvidenceFreshness, number> = {
    recent: 4,
    moderate: 2,
    old: -2,
    unknown: -4,
  };
  score += freshnessBonus[freshness];

  return clamp(Math.round(score), 5, 98);
}

export function confidenceFromEvidence(
  evidenceType: EvidenceType,
  freshness: EvidenceFreshness,
): number {
  const base: Record<EvidenceType, number> = {
    questionnaire: 48,
    certificate: 78,
    signal: 68,
    upload: 60,
  };
  const freshnessBonus: Record<EvidenceFreshness, number> = {
    recent: 20,
    moderate: 12,
    old: 4,
    unknown: 0,
  };
  return clamp(base[evidenceType] + freshnessBonus[freshness], 0, 98);
}

export function recommendationsFor(partner: {
  readiness: number;
  cryptoType: CryptoType;
  keySize: string;
  flowCriticality: FlowCriticality;
  migrationDifficulty: number;
}): string[] {
  const recommendations: string[] = [];

  if (partner.cryptoType === 'rsa' || partner.cryptoType === 'ecc') {
    recommendations.push(
      'Migrate to NIST FIPS 203 (ML-KEM), FIPS 204 (ML-DSA) or FIPS 205 (SLH-DSA).',
    );
    recommendations.push(
      'Run hybrid classical + PQC cryptography during the transition period.',
    );
  }

  if (partner.readiness < 50) {
    recommendations.push(
      'Critical readiness gap: start an immediate cryptographic discovery and upgrade plan.',
    );
  } else if (partner.readiness < 70) {
    recommendations.push('Schedule the PQC upgrade within the next 6 months.');
  } else if (partner.readiness < 85) {
    recommendations.push('Close remaining evidence gaps and validate PQC deployment.');
  } else {
    recommendations.push('Maintain evidence freshness and monitor algorithm guidance.');
  }

  if (partner.keySize === '1024') {
    recommendations.push('1024-bit keys are deprecated — replace them immediately.');
  } else if (partner.keySize === '2048' && partner.readiness < 70) {
    recommendations.push('Use 3072/4096-bit keys or PQC while migration is underway.');
  }

  if (partner.flowCriticality === 'Critical' || partner.flowCriticality === 'High') {
    recommendations.push(
      'Prioritize this partner because high-criticality data flows through it.',
    );
  }

  if (partner.migrationDifficulty >= 75) {
    recommendations.push(
      'High migration difficulty: phase the rollout and protect long-lived records first.',
    );
  }

  return recommendations.slice(0, 5);
}

export function riskTone(value: RiskLevel): string {
  return RISK_LEVEL_META[value].badge;
}
