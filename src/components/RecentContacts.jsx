import { ExternalLink } from 'lucide-react';

const statusClass = {
  novo:       'bg-[rgba(91,53,181,0.10)] text-[#5B35B5]',
  atendido:   'bg-[rgba(74,144,217,0.10)] text-[#4A90D9]',
  qualificado:'bg-[rgba(245,166,35,0.14)] text-[#B7780A]',
  agendado:   'bg-[rgba(0,191,165,0.10)] text-[#00BFA5]',
  convertido: 'bg-[rgba(0,191,165,0.14)] text-[#00876E]'
};

export function RecentContacts({ rows }) {
  return (
    <section
      className="rounded-2xl border border-[#E5E7EB] bg-white transition-colors dark:border-white/10 dark:bg-[#111827]"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <div className="border-b border-[#E5E7EB] px-5 py-4 dark:border-white/10">
        <h3 className="text-[15px] font-medium text-[#1A1A2E] dark:text-slate-100">Contatos Recentes</h3>
        <p className="text-[13px] text-[#6B7280] dark:text-slate-400">Leads capturados via WhatsApp e Chatwoot</p>
      </div>
      <div className="divide-y divide-[#F3F4F6] dark:divide-white/[0.06]">
        {rows.map((lead) => (
          <article key={lead.id} className="grid gap-3 px-5 py-4 transition hover:bg-[#F9FAFB] dark:hover:bg-white/[0.03] sm:grid-cols-[1fr_auto]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-[13px] font-medium text-[#1A1A2E] dark:text-slate-100">{lead.nome || 'Sem nome'}</strong>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${statusClass[lead.status] || statusClass.novo}`}>
                  {lead.status || 'novo'}
                </span>
              </div>
              <p className="mt-1 text-[13px] text-[#6B7280] dark:text-slate-400">{lead.telefone}</p>
              <div className="mt-1.5 flex flex-wrap gap-2 text-[12px] text-[#9CA3AF] dark:text-slate-500">
                <span>{originLabel(lead.origem)}</span>
                <span>·</span>
                <span>{new Date(lead.created_at).toLocaleString('pt-BR')}</span>
                <span>·</span>
                <span>{lead.responded ? 'Respondido' : 'Sem resposta'}</span>
              </div>
            </div>
            {lead.chatwoot_url && (
              <a href={lead.chatwoot_url} target="_blank" rel="noreferrer"
                className="grid h-9 w-9 place-items-center rounded-lg border border-[#E5E7EB] text-[#6B7280] transition hover:border-purple-soft hover:text-purple-mid dark:border-white/10 dark:text-slate-400">
                <ExternalLink size={15} />
              </a>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function originLabel(v) {
  if (v === 'meta') return 'Meta Ads';
  if (v === 'google') return 'Google Ads';
  return 'Orgânico';
}
