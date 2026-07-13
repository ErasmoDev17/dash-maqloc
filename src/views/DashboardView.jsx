import { AcquisitionCharts } from '../components/AcquisitionCharts.jsx';
import { DashboardCharts } from '../components/DashboardCharts.jsx';
import { LeadsTable } from '../components/LeadsTable.jsx';

export default function DashboardView({ data }) {
  return (
    <>
      <AcquisitionCharts monthly={data?.acquisitionMonthly || []} channels={data?.acquisitionChannels || []} />
      <DashboardCharts evolution={data?.evolution || []} funnel={data?.funnel || []} />
      <LeadsTable title="Todos os Leads" description="Meta Ads, Google Ads e leads organicos" rows={data?.leads || []} />
    </>
  );
}
