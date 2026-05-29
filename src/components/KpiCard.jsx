const toneMap = {
  blue:   { color: '#5B35B5', track: '#EDE9FF' },
  green:  { color: '#00BFA5', track: '#E0F7F5' },
  yellow: { color: '#F5A623', track: '#FEF3DC' },
  red:    { color: '#E040A0', track: '#FCE4F3' }
};

const CIRCUMFERENCE = 100.53;

function DonutRing({ color, track, pct = 0.72 }) {
  const offset = (1 - pct) * CIRCUMFERENCE;
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" className="shrink-0">
      <circle cx="20" cy="20" r="16" fill="none" stroke={track} strokeWidth="4" className="dark:opacity-20" />
      <circle
        cx="20" cy="20" r="16"
        fill="none"
        stroke={color}
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={CIRCUMFERENCE}
        strokeDashoffset={offset}
        transform="rotate(-90 20 20)"
      />
    </svg>
  );
}

export function KpiCard({ label, value, detail, tone }) {
  const { color, track } = toneMap[tone] || toneMap.blue;

  return (
    <article
      className="rounded-xl border border-[#E5E7EB] bg-white p-3 transition-colors sm:rounded-2xl sm:p-4 lg:p-5 dark:border-white/10 dark:bg-[#111827]"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[12px] text-[#6B7280] sm:text-[13px] dark:text-slate-400">{label}</p>
        <DonutRing color={color} track={track} />
      </div>
      <strong className="block text-[22px] font-medium leading-tight text-[#1A1A2E] sm:text-[26px] lg:text-[28px] dark:text-slate-100">{value}</strong>
      <span className="mt-0.5 block text-[11px] text-[#6B7280] sm:text-[12px] dark:text-slate-500">{detail}</span>
    </article>
  );
}
