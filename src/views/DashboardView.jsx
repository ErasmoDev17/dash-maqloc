import { AcquisitionCharts } from '../components/AcquisitionCharts.jsx';
import { DashboardCharts } from '../components/DashboardCharts.jsx';
import { LeadsTable } from '../components/LeadsTable.jsx';
import { OrganicLeadsTable } from '../components/OrganicLeadsTable.jsx';
import { RecentContacts } from '../components/RecentContacts.jsx';
import { TopAdsTable } from '../components/TopAdsTable.jsx';

export default function DashboardView({ data }) {
  return (
    <>
      <AcquisitionCharts monthly={data?.acquisitionMonthly || []} channels={data?.acquisitionChannels || []} />
      <DashboardCharts evolution={data?.evolution || []} funnel={data?.funnel || []} />
      <LeadsTable title="Todos os Leads" description="Meta Ads, Google Ads e leads organicos" rows={data?.leads || []} />
      <OrganicLeadsTable rows={data?.organicLeads || []} />
      <div className="grid gap-4 2xl:grid-cols-[1.4fr_0.9fr]">
        <div className="space-y-5">
          <TopAdsTable title="Top 10 Meta Ads" platform="meta" rows={data?.topAds?.meta || []} />
          <TopAdsTable title="Top 10 Google Ads" platform="google" rows={data?.topAds?.google || []} />
        </div>
        <RecentContacts rows={data?.recentLeads || []} />
      </div>
    </>
  );
}
