import { subDays, startOfDay, endOfDay, parseISO } from 'date-fns';

export function getDateRange({ period, startDate, endDate }) {
  const now = new Date();

  if (period === 'custom' && startDate && endDate) {
    return {
      start: startOfDay(parseISO(startDate)).toISOString(),
      end: endOfDay(parseISO(endDate)).toISOString()
    };
  }

  if (period === 'yesterday') {
    const yesterday = subDays(now, 1);
    return {
      start: startOfDay(yesterday).toISOString(),
      end: endOfDay(yesterday).toISOString()
    };
  }

  const days = period === 'today' ? 0 : period === '30d' ? 29 : 6;
  return {
    start: startOfDay(subDays(now, days)).toISOString(),
    end: endOfDay(now).toISOString()
  };
}

export function calculateSummary(metrics, leads) {
  const totals = metrics.reduce(
    (acc, item) => {
      acc.spend += Number(item.spend || 0);
      acc.impressions += Number(item.impressions || 0);
      acc.clicks += Number(item.clicks || 0);
      acc.conversions += Number(item.conversions || 0);
      acc.revenue += Number(item.revenue || 0);
      return acc;
    },
    { spend: 0, impressions: 0, clicks: 0, conversions: 0, revenue: 0 }
  );

  const leadCount = leads.length || totals.conversions;
  const cpl = leadCount > 0 ? totals.spend / leadCount : 0;
  const roas = totals.spend > 0 ? totals.revenue / totals.spend : average(metrics, 'roas');
  const conversionRate = totals.clicks > 0 ? (leadCount / totals.clicks) * 100 : 0;

  return {
    investment: totals.spend,
    impressions: totals.impressions,
    clicks: totals.clicks,
    leads: leadCount,
    cpl,
    revenue: totals.revenue,
    roas,
    conversionRate
  };
}

export function buildEvolution(metrics) {
  const byDate = new Map();

  for (const item of metrics) {
    const key = item.date;
    const current = byDate.get(key) || { date: key, spend: 0, conversions: 0, revenue: 0 };
    current.spend += Number(item.spend || 0);
    current.conversions += Number(item.conversions || 0);
    current.revenue += Number(item.revenue || 0);
    byDate.set(key, current);
  }

  return [...byDate.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((item) => ({
      date: item.date.slice(5),
      cpa: item.conversions > 0 ? item.spend / item.conversions : 0,
      roas: item.spend > 0 ? item.revenue / item.spend : 0,
      conversas: item.conversions
    }));
}

export function buildFunnel(metrics, leads) {
  const summary = calculateSummary(metrics, leads);
  const qualified = leads.filter((lead) => ['qualificado', 'agendado', 'convertido'].includes(lead.status)).length;
  const scheduled = leads.filter((lead) => ['agendado', 'convertido'].includes(lead.status)).length;

  return [
    { stage: 'Impressões', value: summary.impressions },
    { stage: 'Cliques', value: summary.clicks },
    { stage: 'Conversas', value: summary.leads },
    { stage: 'Qualificados', value: qualified },
    { stage: 'Agendamentos', value: scheduled }
  ];
}

export function buildTopAds(metrics, platform) {
  const filtered = platform === 'all' ? metrics : metrics.filter((item) => item.platform === platform);
  return filtered
    .map((item) => ({
      platform: item.platform,
      campaign: item.campaign_name || item.campaign_id || 'Campanha sem nome',
      group: item.adset_name || item.ad_group_name || item.adset_id || 'Grupo sem nome',
      ad: item.ad_name || item.ad_id || 'Anúncio sem nome',
      keyword: item.keyword || '-',
      ctr: Number(item.ctr || 0),
      cpc: Number(item.cpc || 0),
      cpl: Number(item.conversions || 0) > 0 ? Number(item.spend || 0) / Number(item.conversions || 1) : 0,
      conversations: Number(item.conversions || 0),
      roas: Number(item.roas || 0)
    }))
    .sort((a, b) => b.conversations - a.conversations || a.cpl - b.cpl)
    .slice(0, 10);
}

function average(items, field) {
  const values = items.map((item) => Number(item[field] || 0)).filter((value) => value > 0);
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}
