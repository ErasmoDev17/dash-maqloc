export const META_CONVERSATION_ACTION_TYPES = [
  'onsite_conversion.messaging_conversation_started_7d',
  'onsite_conversion.messaging_first_reply',
  'messaging_conversation_started_7d'
];

export const META_LEAD_ACTION_TYPES = [
  'lead',
  'onsite_conversion.lead_grouped'
];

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
      const spend = toNumber(item.spend);
      const impressions = toNumber(item.impressions);
      const clicks = toNumber(item.clicks);
      const reach = toNumber(item.reach);
      const revenue = toNumber(item.revenue);
      const roas = toNumber(item.roas);
      const conversions = toNumber(item.conversions);
      const metaConversations = toNumber(item.meta_conversations);
      const metaLeads = toNumber(item.meta_leads);

      acc.spend += spend;
      acc.impressions += impressions;
      acc.reach += reach;
      acc.clicks += clicks;
      acc.conversions += conversions;
      acc.metaConversations += metaConversations;
      acc.metaLeads += metaLeads;
      acc.revenue += revenue;
      acc.roasWeight += roas && spend ? roas * spend : 0;
      acc.roasSpend += roas && spend ? spend : 0;
      acc.roasTotal += roas;
      acc.roasCount += roas ? 1 : 0;
      return acc;
    },
    {
      spend: 0,
      impressions: 0,
      reach: 0,
      clicks: 0,
      conversions: 0,
      metaConversations: 0,
      metaLeads: 0,
      revenue: 0,
      roasWeight: 0,
      roasSpend: 0,
      roasTotal: 0,
      roasCount: 0
    }
  );

  const leadsChatwoot = leads.length;
  const metaConversations = totals.metaConversations || totals.conversions;
  const metaLeads = totals.metaLeads || totals.conversions;
  const roasMeta = totals.roasSpend
    ? totals.roasWeight / totals.roasSpend
    : totals.roasCount
      ? totals.roasTotal / totals.roasCount
      : 0;
  const roasReal = totals.spend ? totals.revenue / totals.spend : 0;

  return {
    investment: totals.spend,
    spend: totals.spend,
    impressions: totals.impressions,
    reach: totals.reach,
    frequency: totals.reach ? totals.impressions / totals.reach : 0,
    clicks: totals.clicks,
    ctr: totals.impressions ? (totals.clicks / totals.impressions) * 100 : 0,
    cpc: totals.clicks ? totals.spend / totals.clicks : 0,
    cpm: totals.impressions ? (totals.spend / totals.impressions) * 1000 : 0,
    leads: leadsChatwoot || metaConversations,
    leadsChatwoot,
    metaConversations,
    metaLeads,
    cpl: (leadsChatwoot || metaConversations) ? totals.spend / (leadsChatwoot || metaConversations) : 0,
    revenue: totals.revenue,
    roas: roasMeta,
    roasMeta,
    roasReal,
    conversionRate: totals.clicks ? ((leadsChatwoot || metaConversations) / totals.clicks) * 100 : 0
  };
}

export function buildEvolution(metrics) {
  const values = new Map();

  for (const metric of metrics) {
    const spend = toNumber(metric.spend);
    const roas = toNumber(metric.roas);
    const current = values.get(metric.date) || { date: metric.date, spend: 0, conversions: 0, roasWeight: 0, roasSpend: 0 };
    current.spend += spend;
    current.conversions += toNumber(metric.conversions);
    current.roasWeight += roas && spend ? roas * spend : 0;
    current.roasSpend += roas && spend ? spend : 0;
    values.set(metric.date, current);
  }

  return [...values.values()]
    .sort((first, second) => first.date.localeCompare(second.date))
    .map((item) => ({
      date: item.date.slice(5),
      cpa: item.conversions ? item.spend / item.conversions : 0,
      roas: item.roasSpend ? item.roasWeight / item.roasSpend : 0,
      conversas: item.conversions
    }));
}

export function buildFunnel(metrics) {
  const meta = summarizeFunnelPlatform(metrics, 'meta');
  const google = summarizeFunnelPlatform(metrics, 'google');

  return [
    { stage: 'Alcance', meta: meta.reach, google: google.reach },
    { stage: 'Impressoes', meta: meta.impressions, google: google.impressions },
    { stage: 'Cliques', meta: meta.clicks, google: google.clicks },
    { stage: 'Frequancia', meta: meta.frequency, google: google.frequency },
    { stage: 'Conversas', meta: meta.conversations, google: google.conversations }
  ];
}

function summarizeFunnelPlatform(metrics, platform) {
  const totals = metrics
    .filter((metric) => metric.platform === platform)
    .reduce(
      (acc, item) => {
        const impressions = toNumber(item.impressions);
        const reach = toNumber(item.reach);
        const clicks = toNumber(item.clicks);
        const conversions = toNumber(item.conversions);
        const conversationsFromActions = toNumber(item.meta_conversations);

        acc.impressions += impressions;
        acc.reach += reach;
        acc.clicks += clicks;
        acc.conversations += conversationsFromActions || conversions;
        return acc;
      },
      { impressions: 0, reach: 0, clicks: 0, conversations: 0 }
    );

  return {
    ...totals,
    frequency: totals.reach ? totals.impressions / totals.reach : 0
  };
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

export function getActionValue(actions, actionTypes) {
  if (!Array.isArray(actions)) return 0;
  return actions
    .filter((action) => actionTypes.includes(action.action_type))
    .reduce((total, action) => total + toNumber(action.value), 0);
}

function toDateOnly(date) {
  return date.toISOString().slice(0, 10);
}

function toNumber(value) {
  return Number(value || 0);
}