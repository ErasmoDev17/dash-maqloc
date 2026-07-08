import { memo } from 'react';
import { formatCurrency, formatNumber, formatPercent, formatRatio } from '../utils/formatters.js';

function TopAdsTableComponent({ title, platform, rows }) {
  const isGoogle = platform === 'google';
  const cols = isGoogle
    ? ['Campanha', 'Objetivo de Campanha', 'Grupo de Anuncio', 'Anuncio', 'Palavra-Chave', 'Conversas']
    : ['Campanha', 'Conjunto', 'Anuncio', 'CTR', 'CPC', 'CPL', 'Conversas', 'ROAS'];

  return (
    <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] transition-colors" style={{ boxShadow: 'var(--shadow-card)' }}>
      <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-4">
        <div>
          <h3 className="text-[15px] font-medium text-[var(--color-text-primary)]">{title}</h3>
          <p className="text-[13px] text-[var(--color-text-muted)]">
            {isGoogle ? 'Campanha, objetivo, grupo, anuncio e palavra-chave' : 'Campanha, conjunto e anuncio'}
          </p>
        </div>
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: isGoogle ? '#4A90D9' : '#F97316' }} />
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-left">
          <thead>
            <tr className="border-b border-[var(--color-border)]">
              {cols.map((h) => (
                <th key={h} className="px-5 py-3 text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-faint)]">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-divider)]">
            {rows.length === 0 && (
              <tr>
                <td colSpan={cols.length} className="px-5 py-8 text-[13px] text-[var(--color-text-faint)]">
                  Nenhum dado encontrado no periodo selecionado.
                </td>
              </tr>
            )}

            {rows.map((row, i) => (
              <tr key={`${row.platform}-${row.campaign}-${row.group}-${row.ad}-${i}`} className="transition hover:bg-[var(--color-hover)]">
                {isGoogle ? (
                  <>
                    <td className="max-w-52 px-5 py-3 text-[13px] font-medium text-[var(--color-text-primary)]">{row.campaign}</td>
                    <td className="max-w-44 px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{row.objective || '-'}</td>
                    <td className="max-w-44 px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{row.group}</td>
                    <td className="max-w-44 px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{row.ad}</td>
                    <td className="max-w-44 px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{row.keyword}</td>
                    <td className="px-5 py-3 text-[13px] font-medium text-[var(--color-text-primary)]">{formatNumber(row.conversations)}</td>
                  </>
                ) : (
                  <>
                    <td className="max-w-52 px-5 py-3 text-[13px] font-medium text-[var(--color-text-primary)]">{row.campaign}</td>
                    <td className="max-w-44 px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{row.group}</td>
                    <td className="max-w-44 px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{row.ad}</td>
                    <td className="px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{formatPercent(row.ctr)}</td>
                    <td className="px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{formatCurrency(row.cpc)}</td>
                    <td className="px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{formatCurrency(row.cpl)}</td>
                    <td className="px-5 py-3 text-[13px] font-medium text-[var(--color-text-primary)]">{formatNumber(row.conversations)}</td>
                    <td className="px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{formatRatio(row.roas)}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export const TopAdsTable = memo(TopAdsTableComponent);