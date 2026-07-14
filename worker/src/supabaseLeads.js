import { prepareLeadUpsert, prepareMetricUpsert, runBatched } from './repository.js';
import { fetchWithRetry } from './fetchWithRetry.js';
import { httpError, toNumber } from './utils.js';

const SUPABASE_LEAD_TABLES = [
  { name: 'lead_meta_ads', source: 'meta', dateColumn: 'created_at', map: mapMetaLead },
  { name: 'lead_google_ads', source: 'google', dateColumn: 'created_at', map: mapGoogleLead },
  { name: 'lead_organico', source: 'organico', dateColumn: 'created_at', map: mapOrganicLead }
];

const SUPABASE_METRIC_TABLES = [
  { name: 'metricas_google_ads', source: 'google', dateColumn: 'data_referencia', map: mapGoogleMetric, keep: isDailyGoogleMetric }
];

/**
 * A tabela metricas_google_ads mistura linhas diarias e agregados semanais
 * (tipo_periodo). Os semanais caem na mesma chave de upsert das diarias e
 * inflavam os totais - so a linha diaria entra no dashboard.
 * @param {{ tipo_periodo?: string }} row
 */
export function isDailyGoogleMetric(row) {
  return !row.tipo_periodo || row.tipo_periodo === 'diario';
}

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
  let cursor = null;

  while (true) {
    const url = buildSupabaseUrl(env.SUPABASE_URL, tableName, { ...filters, limit: pageSize, cursor });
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
    const last = page[page.length - 1];
    cursor = { value: last[filters.dateColumn || 'created_at'], id: last.id };
  }

  return rows;
}

export function buildSupabaseUrl(baseUrl, tableName, { startDate, endDate, limit, cursor, dateColumn = 'created_at' }) {
  const url = new URL(`${String(baseUrl).replace(/\/$/, '')}/rest/v1/${tableName}`);
  url.searchParams.set('select', '*');
  url.searchParams.set('order', `${dateColumn}.asc,id.asc`);
  url.searchParams.set('limit', String(limit));

  if (cursor) {
    url.searchParams.set('or', `(${dateColumn}.gt.${cursor.value},and(${dateColumn}.eq.${cursor.value},id.gt.${cursor.id}))`);
  } else if (startDate) {
    url.searchParams.set(dateColumn, buildDateFilter('gte', startDate, dateColumn));
  }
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
    const tableResult = { table: table.name, fetched: rows.length, saved: 0, skipped: 0, errors: [] };
    totalFetched += rows.length;

    const prepared = [];
    for (const row of rows) {
      if (table.keep && !table.keep(row)) {
        tableResult.skipped += 1;
        continue;
      }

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

/**
 * Linha real da tabela metricas_google_ads no Supabase (ver supabase/schema.sql).
 * Os campos em ingles (impressions, reach, clicks, spend, cost, conversions,
 * frequency) nao existem na tabela real hoje - sao fallbacks defensivos do
 * codigo, mantidos aqui para o typecheck refletir o que a funcao de fato aceita.
 * @typedef {object} SupabaseGoogleMetricRow
 * @property {number} id @property {string} created_at
 * @property {string} [data_referencia] @property {string} [data_inicio] @property {string} [data_fim]
 * @property {string} [periodo_rotulo] @property {string} [tipo_periodo]
 * @property {string} [account_name] @property {string} [tipo_campanha] @property {string} [campanha_name]
 * @property {number} [valor_usado] @property {number} [cliques] @property {number} [conversoes]
 * @property {number} [custo_por_conversoes] @property {string} [taxa_conversao] @property {number} [custo_por_cliques]
 * @property {string} [id_conta] @property {number} [impressoes] @property {number} [alcance] @property {number} [frequencia]
 * @property {number} [impressions] @property {number} [reach] @property {number} [clicks]
 * @property {number} [spend] @property {number} [cost] @property {number} [conversions] @property {number} [frequency]
 */

/** @param {SupabaseGoogleMetricRow} row */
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

/**
 * Linha real da tabela lead_meta_ads no Supabase (ver supabase/schema.sql).
 * @typedef {object} SupabaseMetaLeadRow
 * @property {number} id @property {string} created_at
 * @property {string} [campanha] @property {string} [conjunto_de_anuncio] @property {string} [ctwaclid]
 * @property {number} [source_id] @property {string} [nome] @property {string} [telefone]
 * @property {string} [mensagem_do_lead] @property {string} [link_whatsapp] @property {string} [titulo]
 * @property {string} [tipo_de_anuncio]
 */

/** @param {SupabaseMetaLeadRow} row */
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

/**
 * Linha real da tabela lead_google_ads no Supabase (ver supabase/schema.sql).
 * utm_campaing (sic) e o nome real da coluna; utm_campaign e um fallback
 * defensivo que nao existe na tabela hoje.
 * @typedef {object} SupabaseGoogleLeadRow
 * @property {number} id @property {string} created_at
 * @property {string} [nome] @property {string} [telefone] @property {string} [cidade] @property {string} [estado]
 * @property {string} [utm_campaing] @property {string} [utm_campaign] @property {string} [utm_source]
 * @property {string} [utm_medium] @property {string} [utm_content] @property {string} [utm_term]
 * @property {string} [date_time]
 */

/** @param {SupabaseGoogleLeadRow} row */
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

/**
 * Linha real da tabela lead_organico no Supabase (ver supabase/schema.sql).
 * souce/souceApp/conversionSouce (sic) sao os nomes reais das colunas.
 * @typedef {object} SupabaseOrganicLeadRow
 * @property {number} id @property {string} created_at
 * @property {string} [nome] @property {string} [telefone] @property {string} [data]
 * @property {string} [souce] @property {string} [souceApp] @property {string} [conversionSouce]
 * @property {number} [chatwootConversationId] @property {number} [chatwootMessageId] @property {string} [session_id]
 */

/** @param {SupabaseOrganicLeadRow} row */
export function mapOrganicLead(row) {
  return {
    ...row,
    external_id: `supabase:lead_organico:${row.id}`,
    origem: 'organico',
    // souce e o dispositivo do WhatsApp (android/ios/web), nao o canal de
    // entrada - 'web' fazia o lead cair no canal Site na classificacao.
    origem_detalhe: row.conversionSouce || row.souceApp || 'WhatsApp organico',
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



