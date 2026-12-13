import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import cytoscape from 'cytoscape';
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
  NetworkIcon,
  PlayIcon,
  RefreshIcon,
  SearchIcon,
  TrendingDownIcon,
  UsersIcon,
} from '../components/icons';
import { loadNetwork, simulateUpgrade } from '../lib/api';
import { downstreamPartnerIds } from '../lib/network';
import { PARTNER_ROLE_LABELS } from '../lib/constants';
import {
  calculateRiskScore,
  CRYPTO_LABELS,
  EVIDENCE_LABELS,
  RISK_LEVEL_META,
} from '../lib/risk';
import type { NetworkData, RiskSimulation } from '../types';

const LAYOUT_OPTIONS = [
  { value: 'cose', label: 'Force-directed' },
  { value: 'circle', label: 'Circle' },
  { value: 'grid', label: 'Grid' },
  { value: 'breadthfirst', label: 'Hierarchy' },
] as const;

type LayoutName = (typeof LAYOUT_OPTIONS)[number]['value'];

const RISK_COLORS: Record<string, string> = {
  critical: '#e11d48',
  high: '#f59e0b',
  medium: '#3b82f6',
  low: '#10b981',
};

export function NetworkPage() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);

  const [network, setNetwork] = useState<NetworkData | null>(null);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [layoutName, setLayoutName] = useState<LayoutName>('cose');
  const [query, setQuery] = useState('');
  const [searchError, setSearchError] = useState('');
  const [simulation, setSimulation] = useState<RiskSimulation | null>(null);
  const [simulating, setSimulating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setSearchError('');
    const result = await loadNetwork();
    setNetwork(result.network);
    setLive(result.live);
    setError(result.error);
    setSelectedId(null);
    setSimulation(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const partners = useMemo(
    () => network?.nodes.map((node) => node.partner) ?? [],
    [network],
  );

  const selectedNode = useMemo(
    () => network?.nodes.find((node) => node.id === selectedId) ?? null,
    [network, selectedId],
  );

  const stats = useMemo(() => {
    if (!network) {
      return { total: 0, critical: 0, high: 0, confidence: 0, vulnerable: 0 };
    }
    const total = network.nodes.length;
    const critical = network.nodes.filter((node) => node.risk === 'critical').length;
    const high = network.nodes.filter((node) => node.risk === 'high').length;
    const confidence =
      total === 0
        ? 0
        : Math.round(
            network.nodes.reduce((sum, node) => sum + node.confidence, 0) / total,
          );
    const vulnerable = network.nodes.filter(
      (node) =>
        node.partner.cryptoType === 'rsa' || node.partner.cryptoType === 'ecc',
    ).length;
    return { total, critical, high, confidence, vulnerable };
  }, [network]);

  useEffect(() => {
    if (!network || !containerRef.current) return;

    const elements: cytoscape.ElementDefinition[] = [
      ...network.nodes.map((node) => ({
        data: {
          id: node.id,
          label: node.name,
          readiness: node.readiness,
          risk: node.risk,
        },
        classes: `risk-${node.risk}`,
      })),
      ...network.edges.map((edge) => ({
        data: {
          id: edge.id,
          source: edge.source,
          target: edge.target,
        },
        classes: 'supply-edge',
      })),
    ];

    const style: cytoscape.StylesheetJson = [
      {
        selector: 'node',
        style: {
          'background-color': '#3b66f6',
          'border-color': '#ffffff',
          'border-width': 3,
          width: 46,
          height: 46,
          label: 'data(label)',
          color: '#334155',
          'font-family': 'Inter, sans-serif',
          'font-size': 10,
          'font-weight': 600,
          'text-valign': 'bottom',
          'text-halign': 'center',
          'text-margin-y': 8,
          'text-wrap': 'wrap',
          'text-max-width': '92px',
          'text-outline-width': 2,
          'text-outline-color': '#ffffff',
          'overlay-opacity': 0,
        },
      },
      {
        selector: 'node:selected',
        style: {
          'border-width': 5,
          'border-color': '#172154',
          'overlay-color': '#2549eb',
          'overlay-opacity': 0.12,
          'overlay-padding': 10,
        },
      },
      {
        selector: 'edge',
        style: {
          'line-color': '#cbd5e1',
          'target-arrow-color': '#94a3b8',
          'target-arrow-shape': 'triangle',
          'arrow-scale': 0.9,
          width: 1.6,
          opacity: 0.85,
          'curve-style': 'bezier',
        },
      },
      {
        selector: 'edge:selected',
        style: {
          'line-color': '#3b66f6',
          'target-arrow-color': '#3b66f6',
          width: 2.4,
        },
      },
      ...Object.entries(RISK_COLORS).map(([risk, color]) => ({
        selector: `.risk-${risk}`,
        style: {
          'background-color': color,
        },
      })),
    ];

    const cy = cytoscape({
      container: containerRef.current,
      elements,
      style,
      layout: {
        name: 'cose',
        animate: false,
        padding: 45,
        fit: true,
      },
      minZoom: 0.35,
      maxZoom: 2.5,
    });

    cyRef.current = cy;

    cy.on('tap', 'node', (event) => {
      setSelectedId(event.target.id() as string);
      setSimulation(null);
    });
    cy.on('tap', (event) => {
      if (event.target === cy) {
        setSelectedId(null);
      }
    });

    const observer = new ResizeObserver(() => {
      cy.resize();
    });
    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      cy.stop();
      cy.destroy();
      cyRef.current = null;
    };
  }, [network]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;

    const options =
      layoutName === 'breadthfirst'
        ? {
            name: 'breadthfirst',
            directed: true,
            animate: false,
            padding: 45,
            spacingFactor: 1.25,
          }
        : {
            name: layoutName,
            animate: false,
            padding: 45,
          };

    cy.layout(options as cytoscape.LayoutOptions).run();
  }, [layoutName, network]);

  const selectedPartner = selectedNode?.partner;
  const selectedRiskScore = selectedPartner
    ? calculateRiskScore(selectedPartner)
    : 0;
  const downstream = selectedPartner
    ? downstreamPartnerIds(selectedPartner.id, network?.edges ?? [])
    : [];

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cy = cyRef.current;
    if (!cy || query.trim().length === 0) return;
    const matches = cy.nodes().filter((node) =>
      String(node.data('label')).toLowerCase().includes(query.trim().toLowerCase()),
    );
    if (matches.length === 0) {
      setSearchError(`No partner matches “${query.trim()}”.`);
      return;
    }
    setSearchError('');
    const target = matches[0];
    target.select();
    cy.center(target);
    cy.zoom({
      level: 1.35,
      renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
    });
    setSelectedId(target.id());
    setSimulation(null);
  };

  const runSimulation = async () => {
    if (!selectedPartner) return;
    setSimulating(true);
    const result = await simulateUpgrade(selectedPartner, partners);
    setSimulation(result);
    setSimulating(false);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-20 w-full" />
        <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
          <Skeleton className="h-[560px]" />
          <Skeleton className="h-[560px]" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Network intelligence"
        title="Quantum network map"
        description="Explore supplier connections, identify who depends on whom, and simulate how a PQC upgrade changes downstream exposure."
        actions={
          <>
            <Badge tone={live ? 'success' : 'warning'}>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  live ? 'bg-success-500' : 'bg-warning-500'
                }`}
              />
              {live ? 'Live values synced' : 'Synthetic network'}
            </Badge>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadData()}
              loading={loading}
            >
              <RefreshIcon className="h-4 w-4" />
              Refresh
            </Button>
          </>
        }
      />

      {error ? (
        <Callout tone="warning" title="Using the labelled demo network">
          {error}. The graph below is the synthetic Q-READY supply network and all
          analysis features continue to work.
        </Callout>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-secondary-500">
            <UsersIcon className="h-4 w-4 text-primary-500" />
            Partners
          </div>
          <p className="mt-2 text-2xl font-extrabold text-secondary-900">
            {stats.total}
          </p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-secondary-500">
            <span className="h-2 w-2 rounded-full bg-error-500" />
            Critical exposure
          </div>
          <p className="mt-2 text-2xl font-extrabold text-secondary-900">
            {stats.critical}
          </p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-secondary-500">
            <span className="h-2 w-2 rounded-full bg-warning-500" />
            High risk
          </div>
          <p className="mt-2 text-2xl font-extrabold text-secondary-900">
            {stats.high}
          </p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-secondary-500">
            <NetworkIcon className="h-4 w-4 text-accent-500" />
            Avg. confidence
          </div>
          <p className="mt-2 text-2xl font-extrabold text-secondary-900">
            {stats.confidence}%
          </p>
        </Card>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-secondary-100 px-4 py-3">
            <form onSubmit={handleSearch} className="relative min-w-[180px] flex-1">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-secondary-400" />
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSearchError('');
                }}
                className="input-field h-9 py-0 pl-9 pr-20 text-xs"
                placeholder="Find a partner…"
                aria-label="Search partner"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg bg-secondary-100 px-2.5 py-1 text-[10px] font-bold text-secondary-600 hover:bg-secondary-200"
              >
                Locate
              </button>
            </form>

            <select
              value={layoutName}
              onChange={(event) => setLayoutName(event.target.value as LayoutName)}
              className="input-field h-9 w-auto py-0 text-xs"
              aria-label="Graph layout"
            >
              {LAYOUT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  const cy = cyRef.current;
                  if (!cy) return;
                  cy.zoom({
                    level: Math.min(2.5, cy.zoom() * 1.25),
                    renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
                  });
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-secondary-200 text-sm font-bold text-secondary-600 hover:bg-secondary-50"
                aria-label="Zoom in"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => {
                  const cy = cyRef.current;
                  if (!cy) return;
                  cy.zoom({
                    level: Math.max(0.35, cy.zoom() / 1.25),
                    renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
                  });
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-secondary-200 text-sm font-bold text-secondary-600 hover:bg-secondary-50"
                aria-label="Zoom out"
              >
                −
              </button>
              <button
                type="button"
                onClick={() => cyRef.current?.fit(undefined, 45)}
                className="flex h-8 items-center justify-center gap-1 rounded-lg border border-secondary-200 px-2 text-[10px] font-bold text-secondary-600 hover:bg-secondary-50"
              >
                Fit
              </button>
            </div>
          </div>

          {searchError ? (
            <p className="border-b border-warning-100 bg-warning-50 px-4 py-2 text-xs font-medium text-warning-700">
              {searchError}
            </p>
          ) : null}

          <div className="relative">
            <div
              ref={containerRef}
              className="h-[440px] w-full bg-secondary-50/50 sm:h-[560px]"
            />

            <div className="pointer-events-none absolute left-3 top-3 rounded-xl border border-secondary-200/80 bg-white/90 p-3 shadow-sm backdrop-blur">
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-secondary-400">
                Risk legend
              </p>
              <div className="mt-2 space-y-1.5">
                {(['critical', 'high', 'medium', 'low'] as const).map((level) => (
                  <div key={level} className="flex items-center gap-2 text-[10px] font-medium text-secondary-600">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${RISK_LEVEL_META[level].dot}`}
                    />
                    {RISK_LEVEL_META[level].label}
                  </div>
                ))}
              </div>
            </div>

            <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-secondary-950/80 px-3 py-1.5 text-[10px] font-medium text-white backdrop-blur">
              Click a node to inspect · Drag to pan · Scroll to zoom
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          {!selectedNode || !selectedPartner ? (
            <Card>
              <div className="border-b border-secondary-100 px-5 py-4">
                <h2 className="text-base font-bold text-secondary-900">
                  Network overview
                </h2>
                <p className="mt-0.5 text-xs text-secondary-500">
                  Select any node to inspect a partner
                </p>
              </div>
              <div className="p-5">
                <div className="rounded-xl bg-primary-50 p-4 text-sm leading-6 text-primary-800">
                  <p className="font-bold">Downstream risk propagates.</p>
                  <p className="mt-1 text-primary-700/80">
                    {stats.vulnerable} partners still use RSA or ECC. An
                    exploitable weak link can expose every partner reachable from
                    it in the supply chain.
                  </p>
                </div>

                <h3 className="mt-5 text-xs font-bold uppercase tracking-wide text-secondary-500">
                  Highest exposure
                </h3>
                <div className="mt-2 space-y-1">
                  {[...(network?.nodes ?? [])]
                    .sort((a, b) => a.readiness - b.readiness)
                    .slice(0, 4)
                    .map((node) => (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(node.id);
                          const cy = cyRef.current;
                          const element = cy?.getElementById(node.id);
                          if (cy && element) {
                            cy.elements().unselect();
                            element.select();
                            cy.center(element);
                          }
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left transition hover:bg-secondary-50"
                      >
                        <span className="truncate text-xs font-semibold text-secondary-700">
                          {node.name}
                        </span>
                        <span className="ml-2 flex items-center gap-2">
                          <span className="text-[10px] font-bold text-secondary-500">
                            {node.readiness}%
                          </span>
                          <RiskBadge level={node.risk} />
                        </span>
                      </button>
                    ))}
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 border-t border-secondary-100 pt-4">
                  <div className="rounded-xl bg-secondary-50 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-secondary-400">
                      Network density
                    </p>
                    <p className="mt-1 text-lg font-extrabold text-secondary-900">
                      {network && network.nodes.length > 1
                        ? (
                            (network.edges.length /
                              (network.nodes.length * (network.nodes.length - 1))) *
                            100
                          ).toFixed(1)
                        : '0.0'}
                      %
                    </p>
                  </div>
                  <div className="rounded-xl bg-secondary-50 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-secondary-400">
                      Supply edges
                    </p>
                    <p className="mt-1 text-lg font-extrabold text-secondary-900">
                      {network?.edges.length ?? 0}
                    </p>
                  </div>
                </div>
              </div>
            </Card>
          ) : (
            <Card>
              <div className="flex items-start justify-between border-b border-secondary-100 px-5 py-4">
                <div>
                  <h2 className="text-base font-bold text-secondary-900">
                    {selectedPartner.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-secondary-500">
                    {PARTNER_ROLE_LABELS[selectedPartner.role]} ·{' '}
                    {CRYPTO_LABELS[selectedPartner.cryptoType]}
                  </p>
                </div>
                <RiskBadge level={selectedNode.risk} />
              </div>
              <div className="space-y-4 p-5">
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-secondary-50 p-2.5 text-center">
                    <p className="text-[9px] font-bold uppercase tracking-wide text-secondary-400">
                      Ready
                    </p>
                    <p className="mt-1 text-lg font-extrabold text-secondary-900">
                      {selectedPartner.readiness}%
                    </p>
                  </div>
                  <div className="rounded-xl bg-secondary-50 p-2.5 text-center">
                    <p className="text-[9px] font-bold uppercase tracking-wide text-secondary-400">
                      Conf.
                    </p>
                    <p className="mt-1 text-lg font-extrabold text-secondary-900">
                      {selectedPartner.confidence}%
                    </p>
                  </div>
                  <div className="rounded-xl bg-secondary-50 p-2.5 text-center">
                    <p className="text-[9px] font-bold uppercase tracking-wide text-secondary-400">
                      Risk
                    </p>
                    <p className="mt-1 text-lg font-extrabold text-secondary-900">
                      {selectedRiskScore}
                    </p>
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-[10px] font-semibold text-secondary-500">
                    <span>Readiness</span>
                    <span>{selectedPartner.readiness}%</span>
                  </div>
                  <ProgressBar
                    value={selectedPartner.readiness}
                    tone={
                      selectedNode.risk === 'critical'
                        ? 'error'
                        : selectedNode.risk === 'high'
                          ? 'warning'
                          : selectedNode.risk === 'medium'
                            ? 'primary'
                            : 'success'
                    }
                    height="h-1.5"
                  />
                </div>

                <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-xs">
                  <div>
                    <dt className="text-secondary-400">Key / parameters</dt>
                    <dd className="mt-0.5 font-semibold text-secondary-800">
                      {selectedPartner.keySize}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-secondary-400">Evidence</dt>
                    <dd className="mt-0.5 font-semibold text-secondary-800">
                      {EVIDENCE_LABELS[selectedPartner.evidenceType]}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-secondary-400">Flow criticality</dt>
                    <dd className="mt-0.5 font-semibold text-secondary-800">
                      {selectedPartner.flowCriticality}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-secondary-400">Record lifetime</dt>
                    <dd className="mt-0.5 font-semibold text-secondary-800">
                      {selectedPartner.recordLifetime}
                    </dd>
                  </div>
                </dl>

                <div className="rounded-xl border border-secondary-200 p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-secondary-800">
                      Downstream exposure
                    </p>
                    <Badge tone={downstream.length > 0 ? 'warning' : 'success'}>
                      {downstream.length} partner{downstream.length === 1 ? '' : 's'}
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-5 text-secondary-500">
                    {downstream.length > 0
                      ? 'These partners are reachable from this node in the supply chain graph.'
                      : 'No downstream partners are mapped from this node.'}
                  </p>
                  {downstream.length > 0 ? (
                    <p className="mt-2 text-[11px] font-medium text-secondary-700">
                      {downstream
                        .map(
                          (id) =>
                            network?.nodes.find((node) => node.id === id)?.name,
                        )
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  ) : null}
                </div>

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => void runSimulation()}
                    loading={simulating}
                  >
                    <PlayIcon className="h-3.5 w-3.5" />
                    What-if upgrade
                  </Button>
                  <Link
                    to={`/evidence?partner=${encodeURIComponent(
                      selectedPartner.name,
                    )}`}
                    className="inline-flex h-8 items-center justify-center gap-1 rounded-xl border border-secondary-200 px-3 text-xs font-semibold text-secondary-700 hover:bg-secondary-50"
                  >
                    Assess
                    <ArrowUpRightIcon className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {simulation ? (
                  <div className="rounded-xl border border-success-200 bg-success-50 p-3.5">
                    <div className="flex items-center gap-2 text-success-800">
                      <TrendingDownIcon className="h-4 w-4" />
                      <p className="text-xs font-bold">Simulation result</p>
                      <Badge tone={simulation.source === 'api' ? 'success' : 'slate'} className="ml-auto">
                        {simulation.source === 'api' ? 'NetworkX' : 'Local model'}
                      </Badge>
                    </div>
                    <div className="mt-3 flex items-end justify-between">
                      <div>
                        <p className="text-[10px] uppercase tracking-wide text-success-700/70">
                          Current risk
                        </p>
                        <p className="text-lg font-extrabold text-secondary-900">
                          {simulation.currentScore}
                        </p>
                      </div>
                      <TrendingDownIcon className="mb-2 h-5 w-5 text-success-600" />
                      <div className="text-right">
                        <p className="text-[10px] uppercase tracking-wide text-success-700/70">
                          Projected
                        </p>
                        <p className="text-lg font-extrabold text-success-700">
                          {simulation.projectedScore}
                        </p>
                      </div>
                    </div>
                    <p className="mt-2 text-[11px] leading-5 text-success-800/80">
                      {simulation.message}
                    </p>
                  </div>
                ) : null}
              </div>
            </Card>
          )}

          <Card className="p-4">
            <div className="flex items-center gap-2">
              <RiskBadge level="critical" />
              <p className="text-xs font-bold text-secondary-900">
                {stats.critical} critical, {stats.high} high-risk partners
              </p>
            </div>
            <p className="mt-2 text-[11px] leading-5 text-secondary-500">
              Risk levels reflect quantum readiness. Use the risk ranking to
              prioritize migration by business impact instead of technical effort
              alone.
            </p>
            <LinkButton to="/risk" variant="secondary" size="sm" className="mt-3 w-full">
              Open risk ranking
              <ArrowUpRightIcon className="h-3.5 w-3.5" />
            </LinkButton>
          </Card>
        </div>
      </div>
    </div>
  );
}
