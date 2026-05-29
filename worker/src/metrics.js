export function getDateRange({ period, startDate, endDate }) {
  const today = new Date();
  const end = toDateOnly(today);

  if (period === 'custom' && startDate && endDate) {
    return { start: startDate, end: endDate };
  }

  if (period === 'yesterday') {
    const yesterday = new Date(today);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const yDate = toDateOnly(yesterday);
    return { start: yDate, end: yDate };
  }

  const days = period === 'today' ? 0 : period === '30d' ? 29 : 6;
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - days);

  return { start: toDateOnly(start), end };
}

export function calculateSummary(metrics, leads) {
  const totals = metrics.reduce(
    (acc, item) => {
      acc.spend += toNumber(item.spend);
      acc.impressions += toNumber(item.impressions);
      acc.clicks += toNumber(item.clicks);
      acc.conversions += toNumber(item.conversions);
      acc.revenue += toNumber(item.revenue);
      return acc;
    },
    { spend: 0, impressions: 0, clicks: 0, conversions: 0, revenue: 0 }
  );

  const leadCount = leads.length || totals.conversions;

  return {
    investment: totals.spend,
    impressions: totals.impressions,
    clicks: totals.clicks,
    leads: leadCount,
    cpl: leadCount ? totals.spend / leadCount : 0,
    revenue: totals.revenue,
    roas: totals.spend ? totals.revenue / totals.spend : 0,
    conversionRate: totals.clicks ? (leadCount / totals.clicks) * 100 : 0
  };
}

export function buildEvolution(metrics) {
  const values = new Map();

  for (const metric of metrics) {
    const current = values.get(metric.date) || { date: metric.date, spend: 0, conversions: 0, revenue: 0 };
    current.spend += toNumber(metric.spend);
    current.conversions += toNumber(metric.conversions);
    current.revenue += toNumber(metric.revenue);
    values.set(metric.date, current);
  }

  return [...values.values()]
    .sort((first, second) => first.date.localeCompare(second.date))
    .map((item) => ({
      date: item.date.slice(5),
      cpa: item.conversions ? item.spend / item.conversions : 0,
      roas: item.spend ? item.revenue / item.spend : 0,
      conversas: item.conversions
    }));
}

export function buildFunnel(metrics, leads) {
  const summary = calculateSummary(metrics, leads);
  const qualified = leads.filter((lead) => ['qualificado', 'agendado', 'convertido'].includes(lead.status)).length;
  const scheduled = leads.filter((lead) => ['agendado', 'convertido'].includes(lead.status)).length;

  return [
    { stage: 'Impressoes', value: summary.impressions },
    { stage: 'Cliques', value: summary.clicks },
    { stage: 'Conversas', value: summary.leads },
    { stage: 'Qualificados', value: qualified },
    { stage: 'Agendamentos', value: scheduled }
  ];
}

export function buildTopAds(metrics, platform) {
  return metrics
    .filter((metric) => metric.platform === platform)
    .map((metric) => ({
      platform: metric.platform,
      campaign: metric.campaign_name || metric.campaign_id || 'Campanha sem nome',
      group: metric.adset_name || metric.ad_group_name || metric.adset_id || 'Grupo sem nome',
      ad: metric.ad_name || metric.ad_id || 'Anuncio sem nome',
      keyword: metric.keyword || '-',
      ctr: toNumber(metric.ctr),
      cpc: toNumber(metric.cpc),
      cpl: toNumber(metric.conversions) ? toNumber(metric.spend) / toNumber(metric.conversions) : 0,
      conversations: toNumber(metric.conversions),
      roas: toNumber(metric.roas)
    }))
    .sort((first, second) => second.conversations - first.conversations || first.cpl - second.cpl)
    .slice(0, 10);
}

function toDateOnly(date) {
  return date.toISOString().slice(0, 10);
}

function toNumber(value) {
  return Number(value || 0);
}
