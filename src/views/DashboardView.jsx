import { AcquisitionCharts } from '../components/AcquisitionCharts.jsx';
import { DashboardCharts } from '../components/DashboardCharts.jsx';
import { LeadFunnelSection } from '../components/LeadFunnelSection.jsx';
import { LeadsTable } from '../components/LeadsTable.jsx';

export default function DashboardView({ data }) {
  return (
    <>
      <AcquisitionCharts monthly={data?.acquisitionMonthly || []} channels={data?.acquisitionChannels || []} />
      <DashboardCharts evolution={data?.evolution || []} funnel={data?.funnel || []} />
      <LeadFunnelSection funnel={data?.leadFunnel || []} />
      <LeadsTable title="Todos os Leads" description="Meta Ads, Google Ads e leads organicos" rows={data?.leads || []} />
    </>
  );
}
