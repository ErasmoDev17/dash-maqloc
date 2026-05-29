import { formatCurrency, formatNumber, formatPercent, formatRatio } from '../utils/formatters.js';

export function TopAdsTable({ title, platform, rows }) {
  const isGoogle = platform === 'google';
  const cols = ['Campanha', isGoogle ? 'Grupo' : 'Conjunto', 'Anúncio', ...(isGoogle ? ['Palavra-chave'] : []), 'CTR', 'CPC', 'CPL', 'Conversas', 'ROAS'];

  return (
    <section
      className="rounded-2xl border border-[#E5E7EB] bg-white transition-colors dark:border-white/10 dark:bg-[#111827]"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4 dark:border-white/10">
        <div>
          <h3 className="text-[15px] font-medium text-[#1A1A2E] dark:text-slate-100">{title}</h3>
          <p className="text-[13px] text-[#6B7280] dark:text-slate-400">
            {isGoogle ? 'Campanha, grupo, anúncio e palavra-chave' : 'Campanha, conjunto e anúncio'}
          </p>
        </div>
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: isGoogle ? '#4A90D9' : '#5B35B5' }} />
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-left">
          <thead>
            <tr className="border-b border-[#E5E7EB] dark:border-white/10">
              {cols.map((h) => (
                <th key={h} className="px-5 py-3 text-[11px] font-medium uppercase tracking-wide text-[#9CA3AF] dark:text-slate-500">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6] dark:divide-white/[0.06]">
            {rows.map((row, i) => (
              <tr key={`${row.platform}-${row.ad}-${i}`} className="transition hover:bg-[#F9FAFB] dark:hover:bg-white/[0.03]">
                <td className="max-w-52 px-5 py-3 text-[13px] font-medium text-[#1A1A2E] dark:text-slate-100">{row.campaign}</td>
                <td className="max-w-44 px-5 py-3 text-[13px] text-[#6B7280] dark:text-slate-400">{row.group}</td>
                <td className="max-w-44 px-5 py-3 text-[13px] text-[#6B7280] dark:text-slate-400">{row.ad}</td>
                {isGoogle && <td className="max-w-44 px-5 py-3 text-[13px] text-[#6B7280] dark:text-slate-400">{row.keyword}</td>}
                <td className="px-5 py-3 text-[13px] text-[#6B7280] dark:text-slate-400">{formatPercent(row.ctr)}</td>
                <td className="px-5 py-3 text-[13px] text-[#6B7280] dark:text-slate-400">{formatCurrency(row.cpc)}</td>
                <td className="px-5 py-3 text-[13px] text-[#6B7280] dark:text-slate-400">{formatCurrency(row.cpl)}</td>
                <td className="px-5 py-3 text-[13px] font-medium text-[#1A1A2E] dark:text-slate-100">{formatNumber(row.conversations)}</td>
                <td className="px-5 py-3 text-[13px] text-[#6B7280] dark:text-slate-400">{formatRatio(row.roas)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
