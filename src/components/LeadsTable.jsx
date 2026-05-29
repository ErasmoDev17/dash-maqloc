import { ExternalLink } from 'lucide-react';

const statusClass = {
  novo:       'bg-[rgba(91,53,181,0.10)] text-[#5B35B5]',
  atendido:   'bg-[rgba(74,144,217,0.10)] text-[#4A90D9]',
  qualificado:'bg-[rgba(245,166,35,0.14)] text-[#B7780A]',
  agendado:   'bg-[rgba(0,191,165,0.10)] text-[#00BFA5]',
  convertido: 'bg-[rgba(0,191,165,0.14)] text-[#00876E]'
};

export function LeadsTable({ title, description, rows }) {
  return (
    <section
      className="rounded-2xl border border-[#E5E7EB] bg-white transition-colors dark:border-white/10 dark:bg-[#111827]"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <div className="border-b border-[#E5E7EB] px-5 py-4 dark:border-white/10">
        <h3 className="text-[15px] font-medium text-[#1A1A2E] dark:text-slate-100">{title}</h3>
        <p className="text-[13px] text-[#6B7280] dark:text-slate-400">{description}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-left">
          <thead>
            <tr className="border-b border-[#E5E7EB] dark:border-white/10">
              {['Nome', 'Telefone', 'Origem', 'Data', 'Status', 'Conversa'].map((h) => (
                <th key={h} className="px-5 py-3 text-[11px] font-medium uppercase tracking-wide text-[#9CA3AF] dark:text-slate-500">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6] dark:divide-white/[0.06]">
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-5 py-8 text-[13px] text-[#9CA3AF] dark:text-slate-500">Nenhum lead encontrado no período selecionado.</td></tr>
            )}
            {rows.map((lead) => (
              <tr key={lead.id} className="transition hover:bg-[#F9FAFB] dark:hover:bg-white/[0.03]">
                <td className="px-5 py-3 text-[13px] font-medium text-[#1A1A2E] dark:text-slate-100">{lead.nome || 'Sem nome'}</td>
                <td className="px-5 py-3 text-[13px] text-[#6B7280] dark:text-slate-400">{lead.telefone || '-'}</td>
                <td className="px-5 py-3 text-[13px] text-[#6B7280] dark:text-slate-400">{originLabel(lead.origem)}</td>
                <td className="px-5 py-3 text-[13px] text-[#6B7280] dark:text-slate-400">{formatDate(lead.created_at)}</td>
                <td className="px-5 py-3">
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${statusClass[lead.status] || statusClass.novo}`}>
                    {lead.status || 'novo'}
                  </span>
                </td>
                <td className="px-5 py-3">
                  {lead.chatwoot_url
                    ? <a href={lead.chatwoot_url} target="_blank" rel="noreferrer" className="inline-grid h-8 w-8 place-items-center rounded-lg border border-[#E5E7EB] text-[#6B7280] transition hover:border-purple-soft hover:text-purple-mid dark:border-white/10 dark:text-slate-400"><ExternalLink size={14} /></a>
                    : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function originLabel(v) {
  if (v === 'meta') return 'Meta Ads';
  if (v === 'google') return 'Google Ads';
  return 'Orgânico';
}

function formatDate(v) {
  return v ? new Date(v).toLocaleString('pt-BR') : '-';
}
