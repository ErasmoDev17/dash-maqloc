import { KpiCard } from '../components/KpiCard.jsx';
import { LeadsTable } from '../components/LeadsTable.jsx';

export default function OrganicView({ kpis, data, chatwootUrlByPhone }) {
  return (
    <>
      <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2 md:grid-cols-4">
        {kpis.map((item) => <KpiCard key={item.label} {...item} compact />)}
      </div>
      <LeadsTable
        title="Leads Whatsapp"
        description="Whatsapp Direto e Bio Instagram"
        rows={data?.leads || []}
        chatwootUrlByPhone={chatwootUrlByPhone}
      />
    </>
  );
}
