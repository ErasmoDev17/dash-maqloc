import { memo } from 'react';
import { TableCard } from './TableCard.jsx';

function OrganicLeadsTableComponent({ rows }) {
  return (
    <TableCard title="Leads Organicos" description="Conversas que chegaram pelo WhatsApp sem anuncio">
      <div className="overflow-x-auto">
        <table className="min-w-full text-left">
          <thead>
            <tr className="border-b border-[var(--color-border)] border-[var(--color-border-strong)]">
              {['Nome', 'Telefone', 'Data', 'Origem'].map((h) => (
                <th key={h} scope="col" className="px-5 py-3 text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-faint)]">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-divider)]">
            {rows.length === 0 && (
              <tr><td colSpan={4} className="px-5 py-8 text-[13px] text-[var(--color-text-faint)]">Nenhum lead organico encontrado no periodo selecionado.</td></tr>
            )}
            {rows.map((lead) => (
              <tr key={lead.id} className="transition hover:bg-[var(--color-hover)]">
                <td className="px-5 py-3 text-[13px] font-medium text-[var(--color-text-primary)]">{lead.nome || 'Sem nome'}</td>
                <td className="px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{lead.telefone || '-'}</td>
                <td className="px-5 py-3 text-[13px] text-[var(--color-text-muted)]">
                  {lead.created_at ? new Date(lead.created_at).toLocaleString('pt-BR') : '-'}
                </td>
                <td className="px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{lead.origem_detalhe || 'WhatsApp organico'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </TableCard>
  );
}

export const OrganicLeadsTable = memo(OrganicLeadsTableComponent);
