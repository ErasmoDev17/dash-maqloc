import { memo } from 'react';

function OrganicLeadsTableComponent({ rows }) {
  return (
    <section
      className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] transition-colors"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <div className="border-b border-[var(--color-border)] px-5 py-4 border-[var(--color-border-strong)]">
        <h3 className="text-[15px] font-medium text-[var(--color-text-primary)]">Leads Organicos</h3>
        <p className="text-[13px] text-[var(--color-text-muted)]">Conversas que chegaram pelo WhatsApp sem anuncio</p>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-left">
          <thead>
            <tr className="border-b border-[var(--color-border)] border-[var(--color-border-strong)]">
              {['Nome', 'Telefone', 'Data', 'Origem'].map((h) => (
                <th key={h} className="px-5 py-3 text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-faint)]">{h}</th>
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
    </section>
  );
}

export const OrganicLeadsTable = memo(OrganicLeadsTableComponent);
