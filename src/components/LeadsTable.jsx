import { ExternalLink } from 'lucide-react';

const statusClass = {
  novo: 'bg-meta/15 text-meta',
  atendido: 'bg-googleBlue/15 text-googleBlue',
  qualificado: 'bg-googleYellow/20 text-yellow-700 dark:text-googleYellow',
  agendado: 'bg-googleGreen/15 text-googleGreen',
  convertido: 'bg-googleGreen/20 text-googleGreen'
};

export function LeadsTable({ title, description, rows }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-surface-900">
      <div className="border-b border-slate-200 px-4 py-3 dark:border-white/10">
        <h3 className="text-base font-semibold">{title}</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400">{description}</p>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="text-xs uppercase text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Nome</th>
              <th className="px-4 py-3 font-medium">Telefone</th>
              <th className="px-4 py-3 font-medium">Origem</th>
              <th className="px-4 py-3 font-medium">Data</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Conversa</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-white/10">
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-7 text-slate-500 dark:text-slate-400">
                  Nenhum lead encontrado no período selecionado.
                </td>
              </tr>
            )}
            {rows.map((lead) => (
              <tr key={lead.id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                <td className="px-4 py-3 font-medium">{lead.nome || 'Sem nome'}</td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{lead.telefone || '-'}</td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{originLabel(lead.origem)}</td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatDate(lead.created_at)}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-1 text-xs ${statusClass[lead.status] || statusClass.novo}`}>
                    {lead.status || 'novo'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {lead.chatwoot_url ? (
                    <a href={lead.chatwoot_url} target="_blank" rel="noreferrer" title="Abrir conversa" className="inline-grid h-8 w-8 place-items-center rounded-lg border border-slate-300 text-slate-600 hover:text-meta dark:border-white/10 dark:text-slate-300">
                      <ExternalLink size={15} />
                    </a>
                  ) : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function originLabel(value) {
  if (value === 'meta') return 'Meta Ads';
  if (value === 'google') return 'Google Ads';
  return 'Orgânico';
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString('pt-BR') : '-';
}
