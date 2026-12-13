import { Link } from 'react-router-dom';
import {
  Badge,
  Card,
  LinkButton,
  PageHeader,
} from '../components/ui';
import {
  ArrowUpRightIcon,
  CheckCircleIcon,
  ClockIcon,
  ExternalLinkIcon,
  KeyIcon,
  LockIcon,
  SparklesIcon,
  StandardsIcon,
} from '../components/icons';

const STANDARDS = [
  {
    code: 'FIPS 203',
    name: 'ML-KEM',
    type: 'Key encapsulation',
    status: 'Final · Aug 2024',
    replaces: 'RSA / ECDH key establishment',
    description:
      'Module-Lattice-Based Key-Encapsulation Mechanism for establishing shared secrets resistant to quantum attack.',
    useCases: ['TLS and VPN handshakes', 'Supplier API channels', 'Long-lived session keys'],
    href: 'https://csrc.nist.gov/pubs/fips/203/final',
  },
  {
    code: 'FIPS 204',
    name: 'ML-DSA',
    type: 'Digital signature',
    status: 'Final · Aug 2024',
    replaces: 'RSA / ECDSA signatures',
    description:
      'Module-Lattice-Based Digital Signature Algorithm for authenticating documents, software and supply-chain records.',
    useCases: ['Signed invoices and customs data', 'Software supply chain', 'Partner certificates'],
    href: 'https://csrc.nist.gov/pubs/fips/204/final',
  },
  {
    code: 'FIPS 205',
    name: 'SLH-DSA',
    type: 'Hash-based signature',
    status: 'Final · Aug 2024',
    replaces: 'RSA / ECDSA signatures',
    description:
      'Stateless Hash-Based Digital Signature Algorithm, offering a conservative hash-based alternative to lattice schemes.',
    useCases: ['Firmware signing', 'Long-term archives', 'High-assurance trust anchors'],
    href: 'https://csrc.nist.gov/pubs/fips/205/final',
  },
];

const TIMELINE = [
  {
    date: 'Aug 2024',
    title: 'NIST finalizes FIPS 203, 204 and 205',
    detail:
      'The first three post-quantum standards are published, establishing ML-KEM, ML-DSA and SLH-DSA.',
    status: 'Complete',
  },
  {
    date: '2025–2027',
    title: 'Inventory and hybrid pilots',
    detail:
      'Discover cryptographic assets, test hybrid deployments and update procurement requirements.',
    status: 'In progress',
  },
  {
    date: '2028–2030',
    title: 'PQC migration at scale',
    detail:
      'Move externally facing and high-value supply chain systems to PQC or hybrid cryptography.',
    status: 'Planned',
  },
  {
    date: '2030–2035',
    title: 'Retire classical public-key cryptography',
    detail:
      'Deprecate RSA/ECC for new long-lived records and complete legacy remediation.',
    status: 'Planned',
  },
];

export function StandardsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Standards library"
        title="NIST post-quantum cryptography"
        description="Q-READY MAP scores and explains supply-chain readiness against the finalized NIST PQC standards: FIPS 203, 204 and 205."
        actions={
          <>
            <Badge tone="primary">
              <StandardsIcon className="h-3.5 w-3.5" />
              NIST-aligned
            </Badge>
            <LinkButton to="/evidence" size="sm">
              Assess a partner
              <ArrowUpRightIcon className="h-4 w-4" />
            </LinkButton>
          </>
        }
      />

      <Card className="relative overflow-hidden border-0 !bg-secondary-950 p-6 text-white shadow-lift sm:p-8">
        <div className="absolute inset-0 bg-radial-fade" />
        <div className="absolute inset-0 bg-grid opacity-30" />
        <div className="relative grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-center">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-accent-300/20 bg-accent-500/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-accent-300">
              <SparklesIcon className="h-3.5 w-3.5" />
              Harvest now, decrypt later
            </p>
            <h2 className="mt-3 text-balance text-2xl font-extrabold tracking-tight sm:text-3xl">
              Long-lived supply-chain records need quantum-safe trust today.
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-primary-100/70">
              An adversary can capture encrypted data now and decrypt it once a
              cryptographically relevant quantum computer exists. Records with
              10–30 year lifetimes — invoices, customs filings, certificates and
              contracts — are already inside the risk window.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-white/[0.06] p-4 ring-1 ring-white/10">
              <p className="text-2xl font-extrabold">3</p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-primary-200/60">
                Finalized standards
              </p>
            </div>
            <div className="rounded-xl bg-white/[0.06] p-4 ring-1 ring-white/10">
              <p className="text-2xl font-extrabold">10–30</p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-primary-200/60">
                Year risk window
              </p>
            </div>
            <div className="rounded-xl bg-white/[0.06] p-4 ring-1 ring-white/10">
              <p className="text-2xl font-extrabold">2</p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-primary-200/60">
                Algorithm families
              </p>
            </div>
            <div className="rounded-xl bg-white/[0.06] p-4 ring-1 ring-white/10">
              <p className="text-2xl font-extrabold">2035</p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-primary-200/60">
                Migration horizon
              </p>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        {STANDARDS.map((standard) => (
          <Card key={standard.code} className="flex flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                {standard.type === 'Key encapsulation' ? (
                  <KeyIcon className="h-5 w-5" />
                ) : standard.type === 'Digital signature' ? (
                  <LockIcon className="h-5 w-5" />
                ) : (
                  <StandardsIcon className="h-5 w-5" />
                )}
              </div>
              <Badge tone="success">{standard.status}</Badge>
            </div>
            <p className="mt-4 text-xs font-bold uppercase tracking-[0.16em] text-primary-600">
              {standard.code}
            </p>
            <h2 className="mt-1 text-xl font-extrabold tracking-tight text-secondary-900">
              {standard.name}
            </h2>
            <p className="mt-1 text-xs font-semibold text-secondary-500">
              {standard.type} · replaces {standard.replaces}
            </p>
            <p className="mt-3 flex-1 text-sm leading-6 text-secondary-600">
              {standard.description}
            </p>
            <ul className="mt-4 space-y-2">
              {standard.useCases.map((useCase) => (
                <li
                  key={useCase}
                  className="flex items-center gap-2 text-xs text-secondary-600"
                >
                  <CheckCircleIcon className="h-3.5 w-3.5 shrink-0 text-success-500" />
                  {useCase}
                </li>
              ))}
            </ul>
            <a
              href={standard.href}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-primary-600 hover:text-primary-700"
            >
              Read the NIST standard
              <ExternalLinkIcon className="h-3.5 w-3.5" />
            </a>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <div className="flex items-center justify-between border-b border-secondary-100 px-5 py-4">
            <div>
              <h2 className="text-base font-bold text-secondary-900">
                PQC migration timeline
              </h2>
              <p className="mt-0.5 text-xs text-secondary-500">
                A practical horizon for supply-chain planning
              </p>
            </div>
            <ClockIcon className="h-5 w-5 text-secondary-400" />
          </div>
          <div className="p-5 sm:p-6">
            <ol className="relative space-y-6 border-l border-secondary-200 pl-6">
              {TIMELINE.map((item) => (
                <li key={item.title} className="relative">
                  <span
                    className={`absolute -left-[31px] top-0.5 h-4 w-4 rounded-full ring-4 ring-white ${
                      item.status === 'Complete'
                        ? 'bg-success-500'
                        : item.status === 'In progress'
                          ? 'bg-primary-500'
                          : 'bg-secondary-300'
                    }`}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-secondary-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-secondary-600">
                      {item.date}
                    </span>
                    <Badge
                      tone={
                        item.status === 'Complete'
                          ? 'success'
                          : item.status === 'In progress'
                            ? 'primary'
                            : 'slate'
                      }
                    >
                      {item.status}
                    </Badge>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-secondary-900">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-6 text-secondary-500">
                    {item.detail}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </Card>

        <Card>
          <div className="border-b border-secondary-100 px-5 py-4">
            <h2 className="text-base font-bold text-secondary-900">
              Readiness checklist
            </h2>
            <p className="mt-0.5 text-xs text-secondary-500">
              Questions every procurement team should ask
            </p>
          </div>
          <div className="space-y-3 p-5">
            {[
              'Which cryptographic algorithms and key sizes protect our data?',
              'How long must each signed record remain trustworthy?',
              'Can the partner support hybrid RSA + PQC during migration?',
              'Do certificates and contracts reference ML-KEM or ML-DSA?',
              'What is the tested rollback path if PQC interoperability fails?',
              'When was the partner evidence last independently verified?',
            ].map((item) => (
              <div
                key={item}
                className="flex items-start gap-2.5 rounded-xl border border-secondary-200 p-3"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-600">
                  <CheckCircleIcon className="h-3.5 w-3.5" />
                </span>
                <p className="text-xs leading-5 text-secondary-600">{item}</p>
              </div>
            ))}
            <Link
              to="/network"
              className="inline-flex items-center gap-1 pt-1 text-xs font-bold text-primary-600 hover:text-primary-700"
            >
              Apply these checks in the network map
              <ArrowUpRightIcon className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Card>
      </div>

      <Card className="border-primary-200 bg-primary-50/60 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary-600 shadow-sm">
              <StandardsIcon className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-secondary-900">
                How Q-READY MAP uses these standards
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-6 text-secondary-600">
                Readiness estimates reward ML-KEM, ML-DSA and SLH-DSA adoption;
                recommendations flag vulnerable RSA/ECC deployments and long-lived
                records. Risk is never presented without its evidence confidence.
              </p>
            </div>
          </div>
          <LinkButton to="/evidence" variant="secondary" size="sm">
            Run an assessment
            <ArrowUpRightIcon className="h-3.5 w-3.5" />
          </LinkButton>
        </div>
      </Card>
    </div>
  );
}
