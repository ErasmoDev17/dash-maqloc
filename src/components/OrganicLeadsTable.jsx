export function OrganicLeadsTable({ rows }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-surface-900">
      <div className="border-b border-slate-200 px-4 py-3 dark:border-white/10">
        <h3 className="text-base font-semibold">Leads Orgânicos</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400">Conversas que chegaram pelo WhatsApp sem anúncio</p>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="text-xs uppercase text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Nome</th>
              <th className="px-4 py-3 font-medium">Telefone</th>
              <th className="px-4 py-3 font-medium">Data</th>
              <th className="px-4 py-3 font-medium">Origem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-white/10">
            {rows.length === 0 && (
              <tr>
                <td className="px-4 py-6 text-slate-500 dark:text-slate-400" colSpan={4}>
                  Nenhum lead orgânico encontrado no período selecionado.
                </td>
              </tr>
            )}
            {rows.map((lead) => (
              <tr key={lead.id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                <td className="px-4 py-3 font-medium">{lead.nome || 'Sem nome'}</td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{lead.telefone || '-'}</td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                  {lead.created_at ? new Date(lead.created_at).toLocaleString('pt-BR') : '-'}
                </td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{lead.origem_detalhe || 'WhatsApp orgânico'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
