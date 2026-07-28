import { memo } from 'react';
import { formatCurrency, formatNumber } from '../utils/formatters.js';
import { TableCard } from './TableCard.jsx';

function TopAdsTableComponent({ title, platform, rows, totalConversations }) {
  const isGoogle = platform === 'google';
  const cols = isGoogle
    ? ['Campanha', 'Grupo de Anuncio', 'Anuncio', 'Palavra-Chave', 'Conversas']
    : ['Campanha', 'Conjunto', 'Anuncio', 'Impressoes', 'Alcance', 'Cliques', 'Custo por Cliques', 'Conversas', 'Custo por Conversas'];

  return (
    <TableCard
      title={title}
      description={isGoogle ? 'Campanha, grupo, anuncio e palavra-chave' : 'Campanha, conjunto e anuncio'}
      headerExtra={
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wide text-[var(--color-text-faint)]">Total de Conversas</p>
            <p className="text-[15px] font-semibold text-[var(--color-text-primary)]">{totalConversations}</p>
          </div>
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: isGoogle ? '#4A90D9' : '#F97316' }} />
        </div>
      }
    >
      <div className="overflow-x-auto">
        <table className="min-w-full text-left">
          <thead>
            <tr className="border-b border-[var(--color-border)]">
              {cols.map((h) => (
                <th key={h} scope="col" className="px-5 py-3 text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-faint)]">{h}</th>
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
                    <td className="px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{formatNumber(row.impressions)}</td>
                    <td className="px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{formatNumber(row.reach)}</td>
                    <td className="px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{formatNumber(row.clicks)}</td>
                    <td className="px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{formatCurrency(row.cpc)}</td>
                    <td className="px-5 py-3 text-[13px] font-medium text-[var(--color-text-primary)]">{formatNumber(row.conversations)}</td>
                    <td className="px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{formatCurrency(row.cpl)}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </TableCard>
  );
}

export const TopAdsTable = memo(TopAdsTableComponent);