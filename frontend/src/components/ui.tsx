import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  ReactNode,
} from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import type { RiskLevel } from '../types';
import { RISK_LEVEL_META } from '../lib/risk';
import { CheckCircleIcon, InfoIcon } from './icons';

type BadgeTone =
  | 'primary'
  | 'accent'
  | 'success'
  | 'warning'
  | 'error'
  | 'info'
  | 'slate';

const BADGE_TONES: Record<BadgeTone, string> = {
  primary: 'bg-primary-50 text-primary-700 ring-primary-200',
  accent: 'bg-accent-50 text-accent-700 ring-accent-200',
  success: 'bg-success-50 text-success-700 ring-success-200',
  warning: 'bg-warning-50 text-warning-700 ring-warning-200',
  error: 'bg-error-50 text-error-700 ring-error-200',
  info: 'bg-info-50 text-info-700 ring-info-200',
  slate: 'bg-secondary-100 text-secondary-700 ring-secondary-200',
};

export function Badge({
  tone = 'slate',
  className = '',
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${BADGE_TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function RiskBadge({ level }: { level: RiskLevel }) {
  const meta = RISK_LEVEL_META[level];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${meta.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function Card({
  className = '',
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-2xl border border-secondary-200/80 bg-white shadow-card ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? (
          <p className="mb-1.5 text-xs font-bold uppercase tracking-[0.18em] text-primary-600">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-2xl font-bold tracking-tight text-secondary-900 sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-2xl text-sm leading-6 text-secondary-500">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

const STAT_TONES = {
  primary: 'bg-primary-50 text-primary-600',
  accent: 'bg-accent-50 text-accent-600',
  success: 'bg-success-50 text-success-600',
  warning: 'bg-warning-50 text-warning-600',
  error: 'bg-error-50 text-error-600',
  slate: 'bg-secondary-100 text-secondary-600',
} as const;

export function StatCard({
  label,
  value,
  detail,
  icon,
  tone = 'primary',
}: {
  label: string;
  value: ReactNode;
  detail?: string;
  icon?: ReactNode;
  tone?: keyof typeof STAT_TONES;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-secondary-500">
            {label}
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-secondary-900">
            {value}
          </p>
          {detail ? <p className="mt-1 text-xs text-secondary-500">{detail}</p> : null}
        </div>
        {icon ? (
          <span className={`rounded-xl p-2.5 ${STAT_TONES[tone]}`}>{icon}</span>
        ) : null}
      </div>
    </Card>
  );
}

const PROGRESS_TONES = {
  primary: 'bg-primary-500',
  accent: 'bg-accent-500',
  success: 'bg-success-500',
  warning: 'bg-warning-500',
  error: 'bg-error-500',
  slate: 'bg-secondary-500',
} as const;

export function ProgressBar({
  value,
  tone = 'primary',
  className = '',
  height = 'h-2',
}: {
  value: number;
  tone?: keyof typeof PROGRESS_TONES;
  className?: string;
  height?: string;
}) {
  const safeValue = Math.min(100, Math.max(0, Math.round(value)));
  return (
    <div className={`${height} overflow-hidden rounded-full bg-secondary-100 ${className}`}>
      <div
        className={`h-full rounded-full transition-all duration-500 ${PROGRESS_TONES[tone]}`}
        style={{ width: `${safeValue}%` }}
      />
    </div>
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

const BUTTON_VARIANTS = {
  primary:
    'bg-primary-600 text-white shadow-sm hover:bg-primary-700 focus-visible:outline-primary-600',
  secondary:
    'border border-secondary-200 bg-white text-secondary-700 hover:bg-secondary-50 focus-visible:outline-secondary-400',
  ghost:
    'text-secondary-600 hover:bg-secondary-100 hover:text-secondary-900 focus-visible:outline-secondary-400',
  danger:
    'bg-error-600 text-white shadow-sm hover:bg-error-700 focus-visible:outline-error-600',
  dark: 'bg-secondary-900 text-white shadow-sm hover:bg-secondary-800 focus-visible:outline-secondary-900',
} as const;

const BUTTON_SIZES = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-5 text-sm',
} as const;

export function buttonStyles({
  variant = 'primary',
  size = 'md',
  className = '',
}: {
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  className?: string;
}) {
  return `inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={buttonStyles({ variant, size, className })}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : null}
      {children}
    </button>
  );
}

export function LinkButton({
  to,
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}: LinkProps & {
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link to={to} className={buttonStyles({ variant, size, className })} {...props}>
      {children}
    </Link>
  );
}

export function Callout({
  tone = 'info',
  title,
  children,
  className = '',
}: {
  tone?: 'info' | 'success' | 'warning' | 'error';
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const tones = {
    info: 'border-info-200 bg-info-50 text-info-800',
    success: 'border-success-200 bg-success-50 text-success-800',
    warning: 'border-warning-200 bg-warning-50 text-warning-800',
    error: 'border-error-200 bg-error-50 text-error-800',
  };
  const Icon = tone === 'success' ? CheckCircleIcon : InfoIcon;
  return (
    <div className={`rounded-xl border p-4 text-sm ${tones[tone]} ${className}`}>
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          {title ? <p className="font-semibold">{title}</p> : null}
          <div className={title ? 'mt-1' : ''}>{children}</div>
        </div>
      </div>
    </div>
  );
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-sm text-secondary-500">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
      {label}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-xl bg-secondary-200/70 ${className}`}
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-secondary-300 bg-secondary-50/60 px-6 py-14 text-center">
      {icon ? (
        <div className="mb-4 rounded-2xl bg-white p-3 text-primary-600 shadow-sm">
          {icon}
        </div>
      ) : null}
      <h3 className="text-base font-semibold text-secondary-900">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-secondary-500">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
