import { KpiCard } from '../components/KpiCard.jsx';
import { LeadsTable } from '../components/LeadsTable.jsx';
import { TopAdsTable } from '../components/TopAdsTable.jsx';

export default function AdsView({ activeView, trafficKpis, leadKpis, financialKpis, data, chatwootUrlByPhone }) {
  const platformLabel = activeView === 'meta' ? 'Meta Ads' : 'Google Ads';
  const totalConversations = leadKpis.find((item) => item.label === 'Conversas Iniciadas')?.value ?? '0';

  return (
    <>
      <MetricSections traffic={trafficKpis} leads={leadKpis} financial={financialKpis} />
      <LeadsTable
        title={`Leads ${platformLabel}`}
        description="Contatos capturados no periodo selecionado"
        rows={data?.leads || []}
        chatwootUrlByPhone={chatwootUrlByPhone}
      />
      <TopAdsTable
        title={`Top 10 ${platformLabel}`}
        platform={activeView}
        rows={data?.topAds?.[activeView] || []}
        totalConversations={totalConversations}
      />
    </>
  );
}

function MetricSections({ traffic, leads, financial }) {
  return (
    <div className="space-y-3">
      <KpiGroup title="Trafego" items={traffic} />
      <KpiGroup title="WhatsApp e Leads" items={leads} />
      <KpiGroup title="Financeiro" items={financial} />
    </div>
  );
}

function KpiGroup({ title, items }) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">{title}</h3>
      <KpiGrid items={items} />
    </section>
  );
}

function KpiGrid({ items }) {
  return (
    <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
      {items.map((item) => <KpiCard key={item.label} {...item} compact />)}
    </div>
  );
}
