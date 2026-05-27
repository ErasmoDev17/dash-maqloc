import { supabase, hasSupabase } from './supabaseClient.js';
import { mockLeads, mockMetrics } from './mockData.js';
import { buildEvolution, buildFunnel, buildTopAds, calculateSummary, getDateRange } from '../utils/metrics.js';

export async function getDashboard(filters) {
  const range = getDateRange(filters);
  const [metricsResult, leadsResult] = await Promise.all([
    safeFetch(() => fetchMetrics(filters, range), 'metricas_meta_ads / metricas_google_ads'),
    safeFetch(() => fetchLeads(filters, range), 'lead_meta_ads / lead_google_ads / lead_organico')
  ]);

  const metrics = metricsResult.data;
  const leads = leadsResult.data;
  const setupWarnings = [metricsResult.warning, leadsResult.warning].filter(Boolean);

  return {
    updatedAt: new Date().toISOString(),
    filters: { ...filters, ...range },
    setupWarnings,
    summary: calculateSummary(metrics, leads),
    evolution: buildEvolution(metrics),
    funnel: buildFunnel(metrics, leads),
    topAds: {
      meta: buildTopAds(metrics, 'meta'),
      google: buildTopAds(metrics, 'google')
    },
    recentLeads: leads.slice(0, 8),
    organicLeads: leads.filter((lead) => lead.origem === 'organico').slice(0, 25),
    leads: leads.slice(0, 100)
  };
}

export async function getRecentLeads() {
  if (!hasSupabase) return mockLeads();

  const { data, error } = await supabase
    .from('leads')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(25);

  if (error) throw error;
  return data;
}

export async function updateLeadStatus(id, status) {
  if (!status) {
    const error = new Error('Status é obrigatório');
    error.status = 400;
    throw error;
  }

  if (!hasSupabase) return { id, status, ok: true };

  const { data, error } = await supabase
    .from('leads')
    .update({ status })
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function upsertLead(payload) {
  const normalized = normalizeLead(payload);

  if (!normalized.telefone) {
    const error = new Error('Telefone é obrigatório');
    error.status = 400;
    throw error;
  }

  if (!hasSupabase) return { ...normalized, ok: true, mock: true };

  const { data, error } = await supabase
    .from('leads')
    .upsert(normalized, { onConflict: 'telefone' })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function upsertMetric(payload) {
  const normalized = normalizeMetric(payload);

  if (!['meta', 'google'].includes(normalized.platform) || !normalized.campaign_id || !normalized.date) {
    const error = new Error('platform deve ser meta ou google, e campaign_id/date são obrigatórios');
    error.status = 400;
    throw error;
  }

  if (!hasSupabase) return { ...normalized, ok: true, mock: true };

  const { data, error } = await supabase
    .from('campaign_metrics')
    .upsert(normalized, { onConflict: 'platform,campaign_id,adset_id,ad_id,keyword,date' })
    .select()
    .single();

  if (error) throw error;
  return data;
}

async function fetchMetrics(filters, range) {
  if (!hasSupabase) return filterMockMetrics(filters, range);

  const queries = [];

  if (filters.platform === 'all' || filters.platform === 'meta') {
    queries.push(fetchMetricTable('metricas_meta_ads', 'data_inicio', range, mapMetaMetric));
  }

  if (filters.platform === 'all' || filters.platform === 'google') {
    queries.push(fetchMetricTable('metricas_google_ads', 'data_referencia', range, mapGoogleMetric));
  }

  const results = await Promise.all(queries);
  return results.flat();
}

async function safeFetch(fetcher, tableName) {
  try {
    return { data: await fetcher(), warning: null };
  } catch (error) {
    if (isMissingTableError(error)) {
      return {
        data: [],
        warning: `Tabela public.${tableName} não encontrada no Supabase. Execute supabase/schema.sql no SQL Editor.`
      };
    }

    throw error;
  }
}

async function fetchLeads(filters, range) {
  if (!hasSupabase) return filterMockLeads(filters, range);

  const queries = [];

  if (filters.platform === 'all' || filters.platform === 'meta') {
    queries.push(fetchLeadTable('lead_meta_ads', range, mapMetaLead));
  }

  if (filters.platform === 'all' || filters.platform === 'google') {
    queries.push(fetchLeadTable('lead_google_ads', range, mapGoogleLead));
  }

  if (filters.platform === 'all' || filters.platform === 'organico') {
    queries.push(fetchLeadTable('lead_organico', range, mapOrganicLead));
  }

  const results = await Promise.all(queries);
  return results
    .flat()
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

async function fetchMetricTable(table, dateColumn, range, mapper) {
  const { data, error } = await supabase
    .from(table)
    .select('*')
    .gte(dateColumn, range.start.slice(0, 10))
    .lte(dateColumn, range.end.slice(0, 10));

  if (error) throw error;
  return (data || []).map(mapper);
}

async function fetchLeadTable(table, range, mapper) {
  const { data, error } = await supabase
    .from(table)
    .select('*')
    .gte('created_at', range.start)
    .lte('created_at', range.end)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []).map(mapper);
}

function filterMockMetrics(filters, range) {
  return mockMetrics().filter((item) => {
    const inRange = item.date >= range.start.slice(0, 10) && item.date <= range.end.slice(0, 10);
    return inRange && (filters.platform === 'all' || item.platform === filters.platform);
  });
}

function filterMockLeads(filters, range) {
  return mockLeads().filter((item) => {
    const inRange = item.created_at >= range.start && item.created_at <= range.end;
    return inRange && (filters.platform === 'all' || item.origem === filters.platform);
  });
}

function normalizeLead(payload) {
  const phone = String(payload.telefone || payload.phone || payload.whatsapp || '').replace(/\D/g, '');
  const telefone = phone.length === 11 && !phone.startsWith('55') ? `55${phone}` : phone;

  return {
    nome: payload.nome || payload.name || null,
    telefone,
    email: payload.email || null,
    origem: normalizePlatform(payload.origem || payload.source || payload.utm_source || 'organico'),
    status: payload.status || 'novo',
    campanha_id: payload.campanha_id || payload.campaign_id || null,
    adset_id: payload.adset_id || payload.ad_group_id || null,
    ad_id: payload.ad_id || null,
    chatwoot_conversation_id: payload.chatwoot_conversation_id || null,
    chatwoot_url: payload.chatwoot_url || null,
    responded: Boolean(payload.responded || payload.respondido),
    raw_payload: payload
  };
}

function normalizeMetric(payload) {
  const impressions = Number(payload.impressions || 0);
  const clicks = Number(payload.clicks || 0);
  const spend = Number(payload.spend || 0);
  const conversions = Number(payload.conversions || payload.conversas || 0);
  const revenue = Number(payload.revenue || payload.receita || 0);

  return {
    platform: normalizePlatform(payload.platform || payload.plataforma),
    campaign_id: payload.campaign_id,
    campaign_name: payload.campaign_name || payload.campanha || null,
    adset_id: payload.adset_id || payload.ad_group_id || '',
    adset_name: payload.adset_name || null,
    ad_group_name: payload.ad_group_name || null,
    ad_id: payload.ad_id || '',
    ad_name: payload.ad_name || null,
    keyword: payload.keyword || '',
    impressions,
    clicks,
    spend,
    cpc: Number(payload.cpc || (clicks > 0 ? spend / clicks : 0)),
    ctr: Number(payload.ctr || (impressions > 0 ? (clicks / impressions) * 100 : 0)),
    conversions,
    revenue,
    roas: Number(payload.roas || (spend > 0 ? revenue / spend : 0)),
    date: payload.date
  };
}

function normalizePlatform(value) {
  const text = String(value || '').toLowerCase();
  if (text.includes('facebook') || text.includes('instagram') || text.includes('meta')) return 'meta';
  if (text.includes('google')) return 'google';
  return text || 'organico';
}

function mapMetaMetric(row) {
  const spend = Number(row.valor_usado || 0);
  const conversions = Number(row.lead || row.contatos || row.mensagens || 0);

  return {
    platform: 'meta',
    campaign_id: row.cliente || `meta-${row.id}`,
    campaign_name: row.cliente || 'Meta Ads',
    adset_id: '',
    adset_name: 'Meta Ads',
    ad_group_name: null,
    ad_id: String(row.id || ''),
    ad_name: 'Campanhas de mensagens',
    keyword: '',
    impressions: Number(row.impressoes || 0),
    clicks: Number(row.clique_no_link || 0),
    spend,
    cpc: Number(row.cpc || 0),
    ctr: Number(row.ctr || 0),
    conversions,
    revenue: 0,
    roas: 0,
    date: toDateOnly(row.data_inicio || row.created_at)
  };
}

function mapGoogleMetric(row) {
  const spend = Number(row.valor_usado || 0);
  const clicks = Number(row.cliques || 0);
  const conversions = Number(row.conversoes || 0);

  return {
    platform: 'google',
    campaign_id: row.campanha_nome || `google-${row.id}`,
    campaign_name: row.campanha_nome || row.account_name || 'Google Ads',
    adset_id: row.tipo_campanha || '',
    adset_name: null,
    ad_group_name: row.tipo_campanha || 'Campanha',
    ad_id: String(row.id || ''),
    ad_name: row.periodo_rotulo || 'Anúncio Google Ads',
    keyword: row.tipo_campanha || '',
    impressions: 0,
    clicks,
    spend,
    cpc: Number(row.custo_por_cliques || (clicks > 0 ? spend / clicks : 0)),
    ctr: 0,
    conversions,
    revenue: 0,
    roas: 0,
    date: toDateOnly(row.data_referencia || row.created_at)
  };
}

function mapMetaLead(row) {
  return {
    id: `meta-${row.id}`,
    nome: row.nome,
    telefone: row.telefone,
    origem: 'meta',
    status: 'novo',
    campanha_id: row.campanha,
    adset_id: row.conjunto_de_anuncio,
    ad_id: row.source_id,
    chatwoot_url: row.link_whatsapp,
    responded: false,
    created_at: row.created_at
  };
}

function mapGoogleLead(row) {
  return {
    id: `google-${row.id}`,
    nome: row.nome,
    telefone: row.telefone,
    origem: 'google',
    status: 'novo',
    campanha_id: row.utm_campaing,
    adset_id: row.utm_content,
    ad_id: row.gclid,
    chatwoot_url: null,
    responded: false,
    created_at: row.created_at
  };
}

function mapOrganicLead(row) {
  return {
    id: `organico-${row.id}`,
    nome: row.nome,
    telefone: row.telefone,
    origem: 'organico',
    origem_detalhe: row.conversionSouce || row.souceApp || row.souce || 'WhatsApp',
    status: 'novo',
    campanha_id: row.conversionSouce || row.souce,
    adset_id: row.souceApp,
    ad_id: row.chatwootMessageId,
    chatwoot_conversation_id: row.chatwootConversationId,
    chatwoot_url: row.chatwootConversationId
      ? `${process.env.CHATWOOT_BASE_URL}/app/accounts/${process.env.CHATWOOT_ACCOUNT_ID}/conversations/${row.chatwootConversationId}`
      : null,
    responded: Boolean(row.chatwootMessageId),
    created_at: row.created_at || row.data
  };
}

function toDateOnly(value) {
  if (!value) return new Date().toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function isMissingTableError(error) {
  return error?.code === 'PGRST205'
    || error?.code === '42P01'
    || String(error?.message || '').includes('Could not find the table');
}
