import { ExternalLink } from 'lucide-react';

const statusClass = {
  novo: 'bg-meta/15 text-meta',
  atendido: 'bg-googleBlue/15 text-googleBlue',
  qualificado: 'bg-googleYellow/20 text-yellow-700 dark:text-googleYellow',
  agendado: 'bg-googleGreen/15 text-googleGreen',
  convertido: 'bg-googleGreen/20 text-googleGreen'
};

export function RecentContacts({ rows }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-surface-900">
      <div className="border-b border-slate-200 px-4 py-3 dark:border-white/10">
        <h3 className="text-base font-semibold">Contatos Recentes</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400">Leads capturados via WhatsApp e Chatwoot</p>
      </div>

      <div className="divide-y divide-slate-200 dark:divide-white/10">
        {rows.map((lead) => (
          <article key={lead.id} className="grid gap-3 px-4 py-4 sm:grid-cols-[1fr_auto]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <strong className="font-medium">{lead.nome || 'Sem nome'}</strong>
                <span className={`rounded-full px-2 py-1 text-xs ${statusClass[lead.status] || statusClass.novo}`}>{lead.status || 'novo'}</span>
              </div>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{lead.telefone}</p>
              <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{originLabel(lead.origem)}</span>
                <span>{new Date(lead.created_at).toLocaleString('pt-BR')}</span>
                <span>{lead.responded ? 'Respondido' : 'Sem resposta'}</span>
              </div>
            </div>
            {lead.chatwoot_url && (
              <a href={lead.chatwoot_url} target="_blank" rel="noreferrer" title="Abrir no Chatwoot" className="grid h-10 w-10 place-items-center rounded-lg border border-slate-300 text-slate-600 hover:text-meta dark:border-white/10 dark:text-slate-300">
                <ExternalLink size={17} />
              </a>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function originLabel(value) {
  if (value === 'meta') return 'Meta Ads';
  if (value === 'google') return 'Google Ads';
  return 'Orgânico';
}
