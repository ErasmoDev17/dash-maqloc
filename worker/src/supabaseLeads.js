import { prepareLeadUpsert, prepareMetricUpsert, runBatched } from './repository.js';
import { fetchWithRetry } from './fetchWithRetry.js';

const SUPABASE_LEAD_TABLES = [
  { name: 'lead_meta_ads', source: 'meta', dateColumn: 'created_at', map: mapMetaLead },
  { name: 'lead_google_ads', source: 'google', dateColumn: 'created_at', map: mapGoogleLead },
  { name: 'lead_organico', source: 'organico', dateColumn: 'created_at', map: mapOrganicLead }
];

const SUPABASE_METRIC_TABLES = [
  { name: 'metricas_google_ads', source: 'google', dateColumn: 'data_referencia', map: mapGoogleMetric }
];

export async function syncSupabaseLeads(env, options = {}) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw httpError(500, 'SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY precisam estar configurados no Worker.');
  }

  const startedAt = Date.now();
  const startDate = normalizeDate(options.startDate);
  const endDate = normalizeDate(options.endDate);
  const summary = [];
  let totalFetched = 0;
  let totalSaved = 0;
  let totalSkipped = 0;

  for (const table of SUPABASE_LEAD_TABLES) {
    const rows = await fetchSupabaseRows(env, table.name, { startDate, endDate, dateColumn: table.dateColumn });
    const tableResult = { table: table.name, fetched: rows.length, saved: 0, skipped: 0, errors: [] };
    totalFetched += rows.length;

    const prepared = [];
    for (const row of rows) {
      const payload = table.map(row);
      if (!payload.telefone) {
        tableResult.skipped += 1;
        totalSkipped += 1;
        continue;
      }

      try {
        const { statement } = prepareLeadUpsert(env.DB, payload);
        prepared.push({ statement, sourceId: row.id });
      } catch (error) {
        tableResult.errors.push({ id: row.id, message: error.message });
      }
    }

    for (const result of await runBatched(env.DB, prepared)) {
      if (result.ok) {
        tableResult.saved += 1;
        totalSaved += 1;
      } else {
        tableResult.errors.push({ id: result.sourceId, message: result.error });
      }
    }

    summary.push(tableResult);
  }

  const metricsSummary = await syncSupabaseMetrics(env, { startDate, endDate });

  return {
    ok: true,
    source: 'supabase',
    synced: totalSaved,
    fetched: totalFetched,
    skipped: totalSkipped,
    metricsSynced: metricsSummary.synced,
    metricsFetched: metricsSummary.fetched,
    filters: { startDate, endDate },
    durationMs: Date.now() - startedAt,
    tables: summary,
    metricsTables: metricsSummary.tables
  };
}

async function fetchSupabaseRows(env, tableName, filters) {
  const rows = [];
  const pageSize = 1000;
  let offset = 0;

  while (true) {
    const url = buildSupabaseUrl(env.SUPABASE_URL, tableName, { ...filters, limit: pageSize, offset });
    const response = await fetchWithRetry(url, {
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        Accept: 'application/json'
      }
    });

    if (!response.ok) {
      const body = await response.text();
      throw httpError(response.status, `Erro ao buscar ${tableName} no Supabase: ${body.slice(0, 240)}`);
    }

    const page = await response.json();
    rows.push(...page);
    if (page.length < pageSize) break;
    offset += pageSize;
  }

  return rows;
}

function buildSupabaseUrl(baseUrl, tableName, { startDate, endDate, limit, offset, dateColumn = 'created_at' }) {
  const url = new URL(`${String(baseUrl).replace(/\/$/, '')}/rest/v1/${tableName}`);
  url.searchParams.set('select', '*');
  url.searchParams.set('order', `${dateColumn}.asc`);
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('offset', String(offset));

  if (startDate) url.searchParams.set(dateColumn, buildDateFilter('gte', startDate, dateColumn));
  if (endDate) url.searchParams.append(dateColumn, buildDateFilter('lte', endDate, dateColumn));

  return url.toString();
}

function buildDateFilter(operator, date, dateColumn) {
  if (dateColumn === 'data_referencia') return `${operator}.${date}`;
  return operator === 'gte' ? `${operator}.${date}T00:00:00-03:00` : `${operator}.${date}T23:59:59-03:00`;
}

async function syncSupabaseMetrics(env, { startDate, endDate }) {
  const summary = [];
  let totalFetched = 0;
  let totalSaved = 0;

  for (const table of SUPABASE_METRIC_TABLES) {
    const rows = await fetchSupabaseRows(env, table.name, { startDate, endDate, dateColumn: table.dateColumn });
    const tableResult = { table: table.name, fetched: rows.length, saved: 0, errors: [] };
    totalFetched += rows.length;

    const prepared = [];
    for (const row of rows) {
      try {
        const { statement } = prepareMetricUpsert(env.DB, table.map(row));
        prepared.push({ statement, sourceId: row.id });
      } catch (error) {
        tableResult.errors.push({ id: row.id, message: error.message });
      }
    }

    for (const result of await runBatched(env.DB, prepared)) {
      if (result.ok) {
        tableResult.saved += 1;
        totalSaved += 1;
      } else {
        tableResult.errors.push({ id: result.sourceId, message: result.error });
      }
    }

    summary.push(tableResult);
  }

  return { synced: totalSaved, fetched: totalFetched, tables: summary };
}

export function mapGoogleMetric(row) {
  const impressions = toNumber(row.impressoes || row.impressions);
  const reach = toNumber(row.alcance || row.reach);
  const clicks = toNumber(row.cliques || row.clicks);
  const spend = toNumber(row.valor_usado || row.spend || row.cost);
  const conversions = toNumber(row.conversoes || row.conversions);
  const frequency = toNumber(row.frequencia || row.frequency) || (reach ? impressions / reach : 0);
  const campaignName = row.campanha_name || row.tipo_campanha || row.account_name || 'Google Ads';
  const date = String(row.data_referencia || row.data_inicio || row.created_at || '').slice(0, 10);

  return {
    ...row,
    platform: 'google',
    campaign_id: row.id_conta ? `${row.id_conta}:${campaignName}` : campaignName,
    campaign_name: campaignName,
    ad_group_name: row.tipo_campanha || null,
    adset_id: row.tipo_campanha || '',
    adset_name: row.tipo_campanha || null,
    ad_id: '',
    ad_name: null,
    keyword: '',
    impressions,
    reach,
    frequency,
    clicks,
    spend,
    cpc: toNumber(row.custo_por_cliques) || (clicks ? spend / clicks : 0),
    conversions,
    cost_per_result: toNumber(row.custo_por_conversoes) || (conversions ? spend / conversions : 0),
    result_type: 'conversoes',
    revenue: 0,
    roas: 0,
    date,
    data_referencia: row.data_referencia,
    data_inicio: row.data_inicio,
    data_fim: row.data_fim,
    raw_source: 'supabase',
    raw_table: 'metricas_google_ads'
  };
}

function toNumber(value) {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value === 'number') return value;
  return Number(String(value).replace(',', '.')) || 0;
}
export function mapMetaLead(row) {
  return {
    ...row,
    external_id: `supabase:lead_meta_ads:${row.id}`,
    origem: 'meta',
    origem_detalhe: row.campanha || row.tipo_de_anuncio || 'Meta Ads',
    nome: row.nome,
    telefone: row.telefone,
    created_at: row.created_at,
    campanha_id: row.campanha,
    campaign_name: row.campanha,
    adset_id: row.conjunto_de_anuncio,
    adset_name: row.conjunto_de_anuncio,
    ad_id: row.source_id || row.ctwaclid,
    ad_name: row.titulo,
    chatwoot_url: row.link_whatsapp,
    message: row.mensagem_do_lead,
    raw_source: 'supabase',
    raw_table: 'lead_meta_ads'
  };
}

export function mapGoogleLead(row) {
  const location = [row.cidade, row.estado].filter(Boolean).join(' / ');
  const campaign = cleanUtm(row.utm_campaing || row.utm_campaign);
  const objective = cleanUtm(row.utm_source);
  const adGroup = cleanUtm(row.utm_medium);
  const ad = cleanUtm(row.utm_content);
  const keyword = cleanUtm(row.utm_term);

  return {
    ...row,
    external_id: `supabase:lead_google_ads:${row.id}`,
    origem: 'google',
    origem_detalhe: objective || 'Google Ads',
    nome: row.nome || (location ? `Lead Google - ${location}` : `Lead Google #${row.id}`),
    telefone: row.telefone || `google-${row.id}`,
    created_at: row.created_at || row.date_time,
    campanha_id: campaign,
    campaign_name: campaign,
    adset_id: adGroup,
    adset_name: adGroup,
    ad_id: ad,
    ad_name: ad,
    keyword,
    raw_source: 'supabase',
    raw_table: 'lead_google_ads'
  };
}

function cleanUtm(value) {
  const text = String(value || '').trim();
  if (!text || text.toLowerCase() === 'empty') return '';
  return text;
}

export function mapOrganicLead(row) {
  return {
    ...row,
    external_id: `supabase:lead_organico:${row.id}`,
    origem: 'organico',
    origem_detalhe: row.conversionSouce || row.souceApp || row.souce || 'WhatsApp orgânico',
    nome: row.nome,
    telefone: row.telefone,
    created_at: row.created_at || row.data,
    chatwoot_conversation_id: row.chatwootConversationId,
    message_id: row.chatwootMessageId,
    session_id: row.session_id,
    raw_source: 'supabase',
    raw_table: 'lead_organico'
  };
}

function normalizeDate(value) {
  const text = String(value || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
}

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}




