import { formatCurrency, formatNumber, formatPercent, formatRatio } from '../utils/formatters.js';

export function TopAdsTable({ title, platform, rows }) {
  const isGoogle = platform === 'google';

  return (
    <section className="rounded-lg border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-surface-900">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-white/10">
        <div>
          <h3 className="text-base font-semibold">{title}</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">{isGoogle ? 'Campanha, grupo, anúncio e palavra-chave' : 'Campanha, conjunto e anúncio'}</p>
        </div>
        <span className={`h-3 w-3 rounded-full ${isGoogle ? 'bg-googleBlue' : 'bg-meta'}`} />
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="text-xs uppercase text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Campanha</th>
              <th className="px-4 py-3 font-medium">{isGoogle ? 'Grupo' : 'Conjunto'}</th>
              <th className="px-4 py-3 font-medium">Anúncio</th>
              {isGoogle && <th className="px-4 py-3 font-medium">Palavra-chave</th>}
              <th className="px-4 py-3 font-medium">CTR</th>
              <th className="px-4 py-3 font-medium">CPC</th>
              <th className="px-4 py-3 font-medium">CPL</th>
              <th className="px-4 py-3 font-medium">Conversas</th>
              <th className="px-4 py-3 font-medium">ROAS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-white/10">
            {rows.map((row, index) => (
              <tr key={`${row.platform}-${row.ad}-${index}`} className="hover:bg-slate-50 dark:hover:bg-white/5">
                <td className="max-w-52 px-4 py-3 font-medium">{row.campaign}</td>
                <td className="max-w-44 px-4 py-3 text-slate-600 dark:text-slate-300">{row.group}</td>
                <td className="max-w-44 px-4 py-3 text-slate-600 dark:text-slate-300">{row.ad}</td>
                {isGoogle && <td className="max-w-44 px-4 py-3 text-slate-600 dark:text-slate-300">{row.keyword}</td>}
                <td className="px-4 py-3">{formatPercent(row.ctr)}</td>
                <td className="px-4 py-3">{formatCurrency(row.cpc)}</td>
                <td className="px-4 py-3">{formatCurrency(row.cpl)}</td>
                <td className="px-4 py-3">{formatNumber(row.conversations)}</td>
                <td className="px-4 py-3">{formatRatio(row.roas)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
