export type Role = 'procurement' | 'security' | 'admin' | 'partner';

export type CryptoType = 'rsa' | 'ecc' | 'hybrid' | 'pqc';
export type EvidenceType = 'questionnaire' | 'certificate' | 'signal' | 'upload';
export type EvidenceFreshness = 'recent' | 'moderate' | 'old' | 'unknown';
export type PartnerRole = 'supplier' | 'carrier' | 'customs' | 'manufacturer';
export type FlowCriticality = 'Critical' | 'High' | 'Medium' | 'Low';
export type RecordLifetime = '10-20 years' | '20-30 years' | '30+ years';
export type RiskLevel = 'critical' | 'high' | 'medium' | 'low';
export type PartnerStatus = 'verified' | 'pending' | 'at-risk';

export interface User {
  id: string;
  name: string;
  email: string;
  organization: string;
  role: Role;
}

export interface PartnerRecord {
  id: string;
  remoteId?: string;
  name: string;
  role: PartnerRole;
  cryptoType: CryptoType;
  keySize: string;
  readiness: number;
  confidence: number;
  evidenceType: EvidenceType;
  evidenceFreshness: EvidenceFreshness;
  flowCriticality: FlowCriticality;
  migrationDifficulty: number;
  recordLifetime: RecordLifetime;
  status: PartnerStatus;
}

export interface NetworkNode {
  id: string;
  name: string;
  role: PartnerRole;
  risk: RiskLevel;
  readiness: number;
  confidence: number;
  partner: PartnerRecord;
}

export interface NetworkEdge {
  id: string;
  source: string;
  target: string;
}

export interface NetworkData {
  nodes: NetworkNode[];
  edges: NetworkEdge[];
}

export interface RiskSimulation {
  partnerId: string;
  partnerName: string;
  currentScore: number;
  projectedScore: number;
  reduction: number;
  affectedPartners: string[];
  source: 'api' | 'local';
  message: string;
}

export interface PortfolioResult {
  partners: PartnerRecord[];
  live: boolean;
  error?: string;
}

export interface AssessmentDraft {
  partnerName: string;
  role: PartnerRole;
  cryptoType: CryptoType;
  keySize: string;
  evidenceType: EvidenceType;
  evidenceFreshness: EvidenceFreshness;
  flowCriticality: FlowCriticality;
  recordLifetime: RecordLifetime;
  migrationDifficulty: number;
  notes: string;
}
