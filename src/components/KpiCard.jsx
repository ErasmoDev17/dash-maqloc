import { memo } from 'react';

const toneMap = {
  blue:   { color: '#F97316', track: 'rgba(249,115,22,0.12)' },
  green:  { color: '#22C55E', track: 'rgba(34,197,94,0.12)' },
  yellow: { color: '#F59E0B', track: 'rgba(245,158,11,0.12)' },
  red:    { color: '#EF4444', track: 'rgba(239,68,68,0.12)' }
};

const CIRCUMFERENCE = 100.53;

function DonutRing({ color, track, pct = 0.72 }) {
  const offset = (1 - pct) * CIRCUMFERENCE;
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" className="shrink-0">
      <circle cx="20" cy="20" r="16" fill="none" stroke={track} strokeWidth="4" />
      <circle
        cx="20" cy="20" r="16"
        fill="none"
        stroke={color}
        strokeWidth="4"
        strokeLinecap="butt"
        strokeDasharray={CIRCUMFERENCE}
        strokeDashoffset={offset}
        transform="rotate(-90 20 20)"
      />
    </svg>
  );
}

function KpiCardComponent({ label, value, detail, tone }) {
  const { color, track } = toneMap[tone] || toneMap.blue;

  return (
    <article
      className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-3 transition-colors hover:bg-[var(--color-bg-elevated)] sm:p-4"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <div className="mb-3 flex items-center justify-between">
        <p className="text-[12px] uppercase tracking-[0.04em] text-[var(--color-text-muted)] sm:text-[13px]">{label}</p>
        <DonutRing color={color} track={track} />
      </div>
      <strong className="block text-[22px] font-semibold leading-tight text-[var(--color-text-primary)] sm:text-[26px]">{value}</strong>
      <span className="mt-1 block text-[11px] text-[var(--color-text-faint)] sm:text-[12px]">{detail}</span>
    </article>
  );
}

export const KpiCard = memo(KpiCardComponent);