import { DEMO_EDGES, DEMO_PARTNERS } from '../data/demo';
import type {
  NetworkData,
  PartnerRecord,
  RiskSimulation,
} from '../types';
import { calculateRiskScore, clamp, riskLevelFromReadiness } from './risk';

export function buildNetwork(partners: PartnerRecord[]): NetworkData {
  const nodes = partners.map((partner) => ({
    id: partner.id,
    name: partner.name,
    role: partner.role,
    risk: riskLevelFromReadiness(partner.readiness),
    readiness: partner.readiness,
    confidence: partner.confidence,
    partner,
  }));

  const nodeIds = new Set(nodes.map((node) => node.id));
  const edges = DEMO_EDGES.filter(
    (edge) => nodeIds.has(edge.source) && nodeIds.has(edge.target),
  );

  return { nodes, edges };
}

export function downstreamPartnerIds(
  partnerId: string,
  edges: NetworkData['edges'],
): string[] {
  const adjacency = new Map<string, string[]>();
  for (const edge of edges) {
    const targets = adjacency.get(edge.source) ?? [];
    targets.push(edge.target);
    adjacency.set(edge.source, targets);
  }

  const visited = new Set<string>();
  const queue = [...(adjacency.get(partnerId) ?? [])];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || visited.has(current)) continue;
    visited.add(current);
    queue.push(...(adjacency.get(current) ?? []));
  }

  return [...visited];
}

export function simulateUpgradeLocally(
  partner: PartnerRecord,
  partners: PartnerRecord[],
  edges: NetworkData['edges'],
): RiskSimulation {
  const affectedIds = downstreamPartnerIds(partner.id, edges);
  const affectedPartners = affectedIds
    .map((id) => partners.find((candidate) => candidate.id === id)?.name)
    .filter((name): name is string => Boolean(name));

  const currentScore = calculateRiskScore(partner);
  const upgradedPartner: PartnerRecord = {
    ...partner,
    readiness: Math.max(partner.readiness, 92),
    cryptoType: 'pqc',
  };
  const projectedScore = calculateRiskScore(upgradedPartner);
  const reduction =
    currentScore === 0
      ? 0
      : Math.round(((currentScore - projectedScore) / currentScore) * 100);

  return {
    partnerId: partner.id,
    partnerName: partner.name,
    currentScore,
    projectedScore,
    reduction: clamp(reduction, 0, 100),
    affectedPartners,
    source: 'local',
    message:
      affectedPartners.length > 0
        ? `Upgrading ${partner.name} to PQC would reduce its own risk by ${clamp(
            reduction,
            0,
            100,
          )}% and strengthen protection for ${affectedPartners.length} downstream partner${
            affectedPartners.length === 1 ? '' : 's'
          }.`
        : `Upgrading ${partner.name} to PQC would reduce its own risk by ${clamp(
            reduction,
            0,
            100,
          )}%. No downstream partners are currently mapped.`,
  };
}

export function mergePortfolioWithDemo(
  remotePartners: PartnerRecord[],
): PartnerRecord[] {
  if (remotePartners.length === 0) return DEMO_PARTNERS;

  const merged = DEMO_PARTNERS.map((demoPartner) => {
    const remote = remotePartners.find(
      (candidate) =>
        candidate.name.trim().toLowerCase() === demoPartner.name.toLowerCase(),
    );
    return remote ? { ...demoPartner, ...remote, id: demoPartner.id } : demoPartner;
  });

  const extras = remotePartners.filter(
    (remote) =>
      !DEMO_PARTNERS.some(
        (demo) => demo.name.toLowerCase() === remote.name.toLowerCase(),
      ),
  );

  return [...merged, ...extras];
}
