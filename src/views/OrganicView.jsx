import { KpiCard } from '../components/KpiCard.jsx';
import { LeadsTable } from '../components/LeadsTable.jsx';

export default function OrganicView({ kpis, data, chatwootUrlByPhone }) {
  return (
    <>
      <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2 md:grid-cols-3">
        {kpis.map((item) => <KpiCard key={item.label} {...item} compact />)}
      </div>
      <LeadsTable
        title="Leads Orgânicos"
        description="WhatsApp direto e link da bio do Instagram"
        rows={data?.leads || []}
        chatwootUrlByPhone={chatwootUrlByPhone}
      />
    </>
  );
}
