import type { Role, User } from '../types';

export const ROLE_META: Record<
  Role,
  { label: string; short: string; description: string; accent: string }
> = {
  procurement: {
    label: 'Procurement Manager',
    short: 'Procurement',
    description: 'Rank suppliers by business risk and request PQC upgrades.',
    accent: 'bg-primary-50 text-primary-700 ring-primary-200',
  },
  security: {
    label: 'Security Analyst',
    short: 'Security',
    description: 'Review cryptographic evidence, confidence and network exposure.',
    accent: 'bg-accent-50 text-accent-700 ring-accent-200',
  },
  admin: {
    label: 'System Administrator',
    short: 'Admin',
    description: 'Operate the network graph, alerts and platform configuration.',
    accent: 'bg-secondary-100 text-secondary-700 ring-secondary-200',
  },
  partner: {
    label: 'Partner Organization',
    short: 'Partner',
    description: 'Submit evidence and track your quantum readiness posture.',
    accent: 'bg-success-50 text-success-700 ring-success-200',
  },
};

export const DEMO_USERS: Record<Role, User> = {
  procurement: {
    id: 'user-procurement',
    name: 'Ava Chen',
    email: 'ava.chen@northwind.example',
    organization: 'Northwind Traders',
    role: 'procurement',
  },
  security: {
    id: 'user-security',
    name: 'Marcus Silva',
    email: 'marcus.silva@qready.example',
    organization: 'Q-READY Security',
    role: 'security',
  },
  admin: {
    id: 'user-admin',
    name: 'Priya Nair',
    email: 'priya.nair@qready.example',
    organization: 'Q-READY Operations',
    role: 'admin',
  },
  partner: {
    id: 'user-partner',
    name: 'Daniel Okoro',
    email: 'daniel.okoro@globalsupply.example',
    organization: 'GlobalSupply Corp',
    role: 'partner',
  },
};

export const PARTNER_ROLE_LABELS = {
  supplier: 'Supplier',
  carrier: 'Carrier / Logistics',
  customs: 'Customs Partner',
  manufacturer: 'Manufacturer',
} as const;
