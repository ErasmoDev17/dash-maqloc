export function OrganicLeadsTable({ rows }) {
  return (
    <section
      className="rounded-2xl border border-[#E5E7EB] bg-white transition-colors dark:border-white/10 dark:bg-[#111827]"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <div className="border-b border-[#E5E7EB] px-5 py-4 dark:border-white/10">
        <h3 className="text-[15px] font-medium text-[#1A1A2E] dark:text-slate-100">Leads Orgânicos</h3>
        <p className="text-[13px] text-[#6B7280] dark:text-slate-400">Conversas que chegaram pelo WhatsApp sem anúncio</p>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-left">
          <thead>
            <tr className="border-b border-[#E5E7EB] dark:border-white/10">
              {['Nome', 'Telefone', 'Data', 'Origem'].map((h) => (
                <th key={h} className="px-5 py-3 text-[11px] font-medium uppercase tracking-wide text-[#9CA3AF] dark:text-slate-500">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6] dark:divide-white/[0.06]">
            {rows.length === 0 && (
              <tr><td colSpan={4} className="px-5 py-8 text-[13px] text-[#9CA3AF] dark:text-slate-500">Nenhum lead orgânico encontrado no período selecionado.</td></tr>
            )}
            {rows.map((lead) => (
              <tr key={lead.id} className="transition hover:bg-[#F9FAFB] dark:hover:bg-white/[0.03]">
                <td className="px-5 py-3 text-[13px] font-medium text-[#1A1A2E] dark:text-slate-100">{lead.nome || 'Sem nome'}</td>
                <td className="px-5 py-3 text-[13px] text-[#6B7280] dark:text-slate-400">{lead.telefone || '-'}</td>
                <td className="px-5 py-3 text-[13px] text-[#6B7280] dark:text-slate-400">
                  {lead.created_at ? new Date(lead.created_at).toLocaleString('pt-BR') : '-'}
                </td>
                <td className="px-5 py-3 text-[13px] text-[#6B7280] dark:text-slate-400">{lead.origem_detalhe || 'WhatsApp orgânico'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
