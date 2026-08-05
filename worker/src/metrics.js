import { dateOnlyDaysAgo, todayDateOnly } from '../../shared/date.js';
import { phoneKeyBR } from '../../shared/phone.js';
import { getActionValue, toNumber } from './utils.js';
import { META_CONVERSATION_ACTION_TYPES, META_LEAD_ACTION_TYPES } from './constants.js';

export { getActionValue, META_CONVERSATION_ACTION_TYPES, META_LEAD_ACTION_TYPES };

export function getDateRange({ period, startDate, endDate }) {
  const end = todayDateOnly();

  if (period === 'custom' && startDate && endDate) {
    return { start: startDate, end: endDate };
  }

  if (period === 'yesterday') {
    const yDate = dateOnlyDaysAgo(1);
    return { start: yDate, end: yDate };
  }

  const days = period === 'today' ? 0 : period === '30d' ? 29 : 6;
  const start = dateOnlyDaysAgo(days);

  return { start, end };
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

  const leadsChatwoot = new Set(leads.map((lead) => lead.telefone)).size;
  const metaConversations = totals.metaConversations || totals.conversions;
  const metaLeads = totals.metaLeads || totals.conversions;
  const roasMeta = totals.roasSpend
    ? totals.roasWeight / totals.roasSpend
    : totals.roasCount
      ? totals.roasTotal / totals.roasCount
      : 0;

  // Receita real vem do valor de venda fechado no Chatwoot (item 4.2), somado por
  // telefone distinto para nao contar a mesma venda 2x quando o cliente tem mais
  // de uma linha em leads (ex.: contato por mais de uma origem). Somado ao
  // totals.revenue do Meta Pixel/purchase, hoje sempre 0 para este negocio.
  const leadRevenue = sumRevenueByDistinctPhone(leads);
  const revenue = totals.revenue + leadRevenue;
  const roasReal = totals.spend ? revenue / totals.spend : 0;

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
    revenue,
    roas: roasMeta,
    roasMeta,
    roasReal,
    conversionRate: totals.clicks ? ((leadsChatwoot || metaConversations) / totals.clicks) * 100 : 0
  };
}

function sumRevenueByDistinctPhone(leads) {
  const revenueByPhone = new Map();
  for (const lead of leads) {
    const valor = toNumber(lead.valor_venda);
    if (valor > 0 && lead.telefone && !revenueByPhone.has(lead.telefone)) {
      revenueByPhone.set(lead.telefone, valor);
    }
  }
  return [...revenueByPhone.values()].reduce((sum, value) => sum + value, 0);
}

const QUALIFIED_LEAD_STATUSES = ['qualificado', 'agendado', 'convertido'];
const OPEN_OPPORTUNITY_STATUSES = ['novo', 'atendido', 'qualificado', 'agendado'];

/**
 * CPLQ, Receita Gerada, ROI e Valor de Oportunidades em Aberto de um canal
 * (pedido do cliente em 05/08). "Qualificado" conta leads que atingiram ou
 * passaram da etapa qualificado (qualificado, agendado ou convertido).
 * Receita e valor em aberto somam o valor_venda 1x por telefone distinto,
 * igual ao card Receita ja existente. spend = 0 (canais sem investimento em
 * anuncios, ex.: Link da Bio) zera cplq e roi.
 * @param {Array<{ status?: string, telefone?: string, valor_venda?: number }>} leads
 * @param {number} spend
 */
export function buildCrmMetrics(leads, spend) {
  const qualifiedCount = leads.filter((lead) => QUALIFIED_LEAD_STATUSES.includes(lead.status)).length;
  const revenue = sumRevenueByDistinctPhone(leads.filter((lead) => lead.status === 'convertido'));
  const openValue = sumRevenueByDistinctPhone(leads.filter((lead) => OPEN_OPPORTUNITY_STATUSES.includes(lead.status)));

  return {
    qualifiedCount,
    cplq: qualifiedCount ? spend / qualifiedCount : 0,
    revenue,
    roi: spend ? (revenue - spend) / spend : 0,
    openValue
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
  const metaCostPerConversion = meta.conversations ? meta.spend / meta.conversations : 0;
  const googleCostPerConversion = google.conversations ? google.spend / google.conversations : 0;
  const totalConversations = meta.conversations + google.conversations;
  const totalSpend = meta.spend + google.spend;

  return [
    { stage: 'Impressoes', meta: meta.impressions, google: google.impressions, total: meta.impressions + google.impressions },
    { stage: 'Alcance', meta: meta.reach, google: google.reach, total: meta.reach + google.reach },
    { stage: 'Cliques', meta: meta.clicks, google: google.clicks, total: meta.clicks + google.clicks },
    { stage: 'Conversas', meta: meta.conversations, google: google.conversations, total: totalConversations },
    {
      stage: 'Custo por Conversas',
      meta: metaCostPerConversion,
      google: googleCostPerConversion,
      total: totalConversations ? totalSpend / totalConversations : 0,
      isCurrency: true
    }
  ];
}

function summarizeFunnelPlatform(metrics, platform) {
  return metrics
    .filter((metric) => metric.platform === platform)
    .reduce(
      (acc, item) => {
        const conversions = toNumber(item.conversions);
        const conversationsFromActions = toNumber(item.meta_conversations);

        acc.impressions += toNumber(item.impressions);
        acc.reach += toNumber(item.reach);
        acc.clicks += toNumber(item.clicks);
        acc.conversations += conversationsFromActions || conversions;
        acc.spend += toNumber(item.spend);
        return acc;
      },
      { impressions: 0, reach: 0, clicks: 0, conversations: 0, spend: 0 }
    );
}

const FUNNEL_IN_SERVICE_STATUSES = ['atendido', 'qualificado', 'agendado'];
const FUNNEL_CHANNELS = ['meta', 'google', 'whatsapp', 'instagram', 'site'];

/**
 * Funil de leads por canal de entrada: quantos chegaram, quantos iniciaram
 * conversa no Chatwoot (telefone casado), quantos estao em atendimento
 * (atendido/qualificado/agendado) e quantos fecharam (convertido).
 * @param {Array<{ channel?: string, telefone?: string, status?: string }>} leads
 * @param {Set<string>|null} chatwootPhoneKeys chaves de telefone (phoneKeyBR) das conversas do Chatwoot
 */
export function buildLeadFunnel(leads, chatwootPhoneKeys = null) {
  const byChannel = new Map(FUNNEL_CHANNELS.map((channel) => [
    channel,
    { channel, arrived: 0, started: 0, inService: 0, closed: 0 }
  ]));

  for (const lead of leads) {
    const row = byChannel.get(lead.channel) || byChannel.get('whatsapp');
    row.arrived += 1;
    if (chatwootPhoneKeys && chatwootPhoneKeys.has(phoneKeyBR(lead.telefone))) row.started += 1;
    if (FUNNEL_IN_SERVICE_STATUSES.includes(lead.status)) row.inService += 1;
    if (lead.status === 'convertido') row.closed += 1;
  }

  return [...byChannel.values()];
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
      impressions: toNumber(metric.impressions),
      reach: toNumber(metric.reach),
      clicks: toNumber(metric.clicks),
      ctr: toNumber(metric.ctr),
      cpc: toNumber(metric.cpc),
      cpl: toNumber(metric.conversions) ? toNumber(metric.spend) / toNumber(metric.conversions) : 0,
      conversations: toNumber(metric.conversions),
      roas: toNumber(metric.roas)
    }))
    .sort((first, second) => second.conversations - first.conversations || first.cpl - second.cpl)
    .slice(0, 10);
}
