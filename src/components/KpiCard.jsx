const toneClass = {
  blue: 'bg-meta/15 text-meta',
  green: 'bg-googleGreen/15 text-googleGreen',
  yellow: 'bg-googleYellow/20 text-yellow-600 dark:text-googleYellow',
  red: 'bg-googleRed/15 text-googleRed'
};

export function KpiCard({ label, value, detail, tone }) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-surface-900">
      <div className={`mb-4 h-1.5 w-12 rounded-full ${toneClass[tone]}`} />
      <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
      <strong className="mt-2 block text-2xl font-semibold tracking-normal">{value}</strong>
      <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{detail}</span>
    </article>
  );
}
