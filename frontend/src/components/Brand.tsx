export function Brand({
  dark = false,
  compact = false,
}: {
  dark?: boolean;
  compact?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-primary-500 via-primary-600 to-accent-500 shadow-lg shadow-primary-950/20">
        <svg
          viewBox="0 0 40 40"
          className="h-7 w-7 text-white"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="20" cy="20" r="3.2" fill="currentColor" />
          <circle cx="9" cy="11" r="2" fill="currentColor" opacity="0.9" />
          <circle cx="31" cy="11" r="2" fill="currentColor" opacity="0.9" />
          <circle cx="9" cy="29" r="2" fill="currentColor" opacity="0.9" />
          <circle cx="31" cy="29" r="2" fill="currentColor" opacity="0.9" />
          <path
            d="M11 12.5 17.5 18M29 12.5 22.5 18M11 27.5 17.5 22M29 27.5 22.5 22"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.8"
          />
        </svg>
      </div>
      {!compact ? (
        <div className="leading-tight">
          <p
            className={`text-[15px] font-extrabold tracking-tight ${
              dark ? 'text-white' : 'text-secondary-900'
            }`}
          >
            Q-READY <span className="text-accent-500">MAP</span>
          </p>
          <p
            className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${
              dark ? 'text-primary-200/80' : 'text-secondary-500'
            }`}
          >
            Quantum readiness
          </p>
        </div>
      ) : null}
    </div>
  );
}
