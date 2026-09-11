import {
  buildCrmMetrics,
  buildEvolution,
  buildFunnel,
  buildLeadFunnel,
  buildTopAds,
  calculateSummary,
  getActionValue,
  getDateRange,
  META_CONVERSATION_ACTION_TYPES,
  META_LEAD_ACTION_TYPES
} from './metrics.js';
import { httpError, toNumber } from './utils.js';
import { LEAD_STATUSES, normalizePhoneBR } from './constants.js';
import { CHANNEL_COLORS, CHANNEL_LABELS } from '../../shared/constants.js';

export async function getDashboard(db, filters, chatwootPhoneKeys = null) {
  const range = getDateRange(filters);
  // acquisitionMonthly/acquisitionChannels so alimentam os graficos do
  // Dashboard geral (DashboardView.jsx); nas abas Meta/Google/Organico esse
  // resultado e descartado, entao evitamos os 2 scans extras em leads.
  const isGeneralView = filters.platform === 'all';
  const [metrics, leads, acquisitionMonthly, acquisitionChannels] = await Promise.all([
    findMetrics(db, filters.platform, range),
    findLeads(db, filters.platform, range),
    isGeneralView ? findAcquisitionMonthly(db) : Promise.resolve([]),
    isGeneralView ? findAcquisitionChannels(db, range) : Promise.resolve([])
  ]);
  const summary = calculateSummary(metrics, leads);

  return {
    updatedAt: latestUpdatedAt(metrics, leads),
    filters: { ...filters, ...range },
    setupWarnings: [],
    summary,
    evolution: buildEvolution(metrics),
    funnel: buildFunnel(metrics),
    acquisitionMonthly,
    acquisitionChannels,
    topAds: {
      meta: buildTopAds(metrics, 'meta'),
      google: buildTopAds(metrics, 'google')
    },
    leadFunnel: buildLeadFunnel(leads, chatwootPhoneKeys),
    crmMetrics: buildCrmMetricsForPlatform(filters.platform, leads, summary.spend),
    recentLeads: leads.slice(0, 8).map(mapLeadRow),
    organicLeads: leads.filter((lead) => lead.origem === 'organico').slice(0, 25).map(mapLeadRow),
    leads: leads.slice(0, 100).map(mapLeadRow)
  };
}

/**
 * CPLQ/Receita Gerada/ROI/Oportunidades em Aberto (item pedido pelo cliente
 * em 05/08) so fazem sentido por canal com investimento (Meta, Google) ou
 * para o Link da Bio (Instagram) dentro dos leads organicos. Fora desses
 * filtros de plataforma, retorna null (Dashboard geral e CRM nao usam isso).
 */
function buildCrmMetricsForPlatform(platform, leads, spend) {
  if (platform === 'meta' || platform === 'google') return buildCrmMetrics(leads, spend);
  if (platform === 'organico') return buildCrmMetrics(leads.filter((lead) => lead.channel === 'instagram'), 0);
  return null;
}

function latestUpdatedAt(metrics, leads) {
  const latest = [...metrics, ...leads].reduce((max, row) => (row.updated_at > max ? row.updated_at : max), '');
  return latest || new Date().toISOString();
}

export async function getRecentLeads(db) {
  const { results } = await db
    .prepare('SELECT * FROM leads ORDER BY created_at DESC LIMIT 25')
    .all();

  return results.map(mapLeadRow);
}


export async function insertMetaSyncLog(db, payload) {
  const now = new Date().toISOString();
  const log = {
    id: payload.id || crypto.randomUUID(),
    source: payload.source || 'meta',
    mode: payload.mode || 'manual',
    status: payload.status || 'success',
    start_date: payload.start_date || null,
    end_date: payload.end_date || null,
    synced: Number(payload.synced || 0),
    duration_ms: Number(payload.duration_ms || 0),
    message: payload.message || null,
    raw_payload: JSON.stringify(payload.raw_payload || {}),
    created_at: payload.created_at || now
  };

  await db.prepare(`
    INSERT INTO meta_sync_logs (
      id, source, mode, status, start_date, end_date, synced,
      duration_ms, message, raw_payload, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    log.id, log.source, log.mode, log.status, log.start_date, log.end_date,
    log.synced, log.duration_ms, log.message, log.raw_payload, log.created_at
  ).run();

  return log;
}

/**
 * @param {D1Database} db
 * @param {string|number} [limit] - Aceita string (ex.: vindo de URLSearchParams) ou number.
 */
export async function getMetaSyncLogs(db, limit = 25) {
  const safeLimit = Math.min(Math.max(Number(limit) || 25, 1), 100);
  const { results } = await db
    .prepare('SELECT * FROM meta_sync_logs ORDER BY created_at DESC LIMIT ?')
    .bind(safeLimit)
    .all();

  return results.map((row) => ({
    ...row,
    raw_payload: parseJson(row.raw_payload)
  }));
}

export async function updateLeadStatus(db, id, status) {
  if (!LEAD_STATUSES.includes(status)) {
    throw httpError(400, 'Status invalido.');
  }

  const now = new Date().toISOString();
  const result = await db
    .prepare('UPDATE leads SET status = ?, updated_at = ? WHERE id = ?')
    .bind(status, now, id)
    .run();

  if (!result.meta.changes) {
    throw httpError(404, 'Lead nao encontrado.');
  }

  return db.prepare('SELECT * FROM leads WHERE id = ?').bind(id).first();
}

/**
 * Anonimiza os campos de identificacao de um lead (LGPD - direito a
 * eliminacao), mantendo a linha para as metricas agregadas (origem,
 * status, datas, atribuicao de campanha) nao ficarem furadas.
 * @param {D1Database} db
 * @param {string} id
 */
export async function eraseLead(db, id) {
  const now = new Date().toISOString();
  const result = await db
    .prepare(`
      UPDATE leads SET
        nome = NULL,
        telefone = ?,
        email = NULL,
        chatwoot_url = NULL,
        raw_payload = '{}',
        updated_at = ?
      WHERE id = ?
    `)
    .bind(`anonimizado:${id}`, now, id)
    .run();

  if (!result.meta.changes) {
    throw httpError(404, 'Lead nao encontrado.');
  }

  return db.prepare('SELECT * FROM leads WHERE id = ?').bind(id).first();
}

const BATCH_CHUNK_SIZE = 50;

export function prepareLeadUpsert(db, payload) {
  const lead = normalizeLead(payload);
  if (!lead.telefone) {
    throw httpError(400, 'Telefone e obrigatorio.');
  }
  if (!lead.external_id) {
    throw httpError(400, 'external_id e obrigatorio para evitar duplicidade.');
  }

  const now = new Date().toISOString();
  const createdAt = normalizeTimestamp(payload.created_at || payload.data || payload.date_time) || now;
  const id = lead.external_id ? `${lead.origem}:${lead.external_id}` : crypto.randomUUID();
  const channel = classifyChannel(lead.origem, lead.origem_detalhe, payload);

  const statement = db.prepare(`
    INSERT INTO leads (
      id, nome, telefone, email, origem, origem_detalhe, status,
      campanha_id, adset_id, ad_id, chatwoot_conversation_id, chatwoot_url,
      responded, external_id, channel, raw_payload, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      nome = excluded.nome,
      telefone = excluded.telefone,
      email = excluded.email,
      origem_detalhe = excluded.origem_detalhe,
      status = excluded.status,
      campanha_id = excluded.campanha_id,
      adset_id = excluded.adset_id,
      ad_id = excluded.ad_id,
      chatwoot_conversation_id = excluded.chatwoot_conversation_id,
      chatwoot_url = excluded.chatwoot_url,
      responded = excluded.responded,
      channel = excluded.channel,
      raw_payload = excluded.raw_payload,
      updated_at = excluded.updated_at
  `).bind(
    id, lead.nome, lead.telefone, lead.email, lead.origem, lead.origem_detalhe, lead.status,
    lead.campanha_id, lead.adset_id, lead.ad_id, lead.chatwoot_conversation_id, lead.chatwoot_url,
    lead.responded ? 1 : 0, lead.external_id, channel, JSON.stringify(payload), createdAt, now
  );

  const row = {
    id,
    nome: lead.nome,
    telefone: lead.telefone,
    email: lead.email,
    origem: lead.origem,
    origem_detalhe: lead.origem_detalhe,
    status: lead.status,
    campanha_id: lead.campanha_id,
    adset_id: lead.adset_id,
    ad_id: lead.ad_id,
    chatwoot_conversation_id: lead.chatwoot_conversation_id,
    chatwoot_url: lead.chatwoot_url,
    responded: lead.responded ? 1 : 0,
    external_id: lead.external_id,
    channel,
    raw_payload: JSON.stringify(payload),
    created_at: createdAt,
    updated_at: now
  };

  return { statement, row };
}

export async function upsertLead(db, payload) {
  const { statement, row } = prepareLeadUpsert(db, payload);
  await statement.run();
  return row;
}

export function prepareMetricUpsert(db, payload) {
  const metric = normalizeMetric(payload);
  if (!['meta', 'google'].includes(metric.platform) || !metric.campaign_id || !metric.date) {
    throw httpError(400, 'platform, campaign_id e date sao obrigatorios.');
  }

  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const actions = payload.raw_meta?.actions || payload.actions || [];
  const metaConversations = getActionValue(actions, META_CONVERSATION_ACTION_TYPES);
  const metaLeads = getActionValue(actions, META_LEAD_ACTION_TYPES);

  const statement = db.prepare(`
    INSERT INTO campaign_metrics (
      id, platform, campaign_id, campaign_name, adset_id, adset_name,
      ad_group_name, ad_id, ad_name, keyword, impressions, reach, frequency, clicks, spend,
      cpc, cpm, ctr, conversions, cost_per_result, result_type, revenue, roas, meta_conversations, meta_leads,
      date, raw_payload, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(platform, campaign_id, adset_id, ad_id, keyword, date) DO UPDATE SET
      campaign_name = excluded.campaign_name,
      adset_name = excluded.adset_name,
      ad_group_name = excluded.ad_group_name,
      ad_name = excluded.ad_name,
      impressions = excluded.impressions,
      reach = excluded.reach,
      frequency = excluded.frequency,
      clicks = excluded.clicks,
      spend = excluded.spend,
      cpc = excluded.cpc,
      cpm = excluded.cpm,
      ctr = excluded.ctr,
      conversions = excluded.conversions,
      cost_per_result = excluded.cost_per_result,
      result_type = excluded.result_type,
      revenue = excluded.revenue,
      roas = excluded.roas,
      meta_conversations = excluded.meta_conversations,
      meta_leads = excluded.meta_leads,
      raw_payload = excluded.raw_payload,
      updated_at = excluded.updated_at
  `).bind(
    id, metric.platform, metric.campaign_id, metric.campaign_name, metric.adset_id, metric.adset_name,
    metric.ad_group_name, metric.ad_id, metric.ad_name, metric.keyword, metric.impressions, metric.reach, metric.frequency, metric.clicks,
    metric.spend, metric.cpc, metric.cpm, metric.ctr, metric.conversions, metric.cost_per_result, metric.result_type, metric.revenue, metric.roas,
    metaConversations, metaLeads, metric.date, JSON.stringify(payload), now, now
  );

  return { statement, row: { ...metric, meta_conversations: metaConversations, meta_leads: metaLeads } };
}

export async function upsertMetric(db, payload) {
  const { statement, row } = prepareMetricUpsert(db, payload);
  await statement.run();
  return row;
}

export async function runBatched(db, items, chunkSize = BATCH_CHUNK_SIZE) {
  const results = [];

  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    try {
      await db.batch(chunk.map((item) => item.statement));
      for (const item of chunk) results.push({ ...item, ok: true });
    } catch (error) {
      for (const item of chunk) results.push({ ...item, ok: false, error: error.message });
    }
  }

  return results;
}

async function findAcquisitionMonthly(db) {
  const months = buildCurrentYearMonths();
  const yearStart = `${months[0].month}-01`;
  const { results } = await db
    .prepare(`
      SELECT substr(created_at, 1, 7) AS month, channel, COUNT(*) AS total
      FROM leads
      WHERE created_at >= ?
      GROUP BY month, channel
      ORDER BY month ASC
    `)
    .bind(yearStart)
    .all();

  const byMonth = new Map(months.map((item) => [item.month, { ...item, meta: 0, google: 0, site: 0, instagram: 0, whatsapp: 0 }]));

  for (const row of results) {
    const current = byMonth.get(row.month);
    if (!current) continue;
    const channel = row.channel || 'whatsapp';
    if (channel in current) current[channel] += Number(row.total || 0);
  }

  return [...byMonth.values()];
}

async function findAcquisitionChannels(db, range) {
  const { results } = await db
    .prepare(`
      SELECT channel, COUNT(*) AS total
      FROM leads
      WHERE created_at >= ? AND created_at < ?
      GROUP BY channel
    `)
    .bind(range.start, nextDay(range.end))
    .all();

  const totals = { meta: 0, google: 0, site: 0, instagram: 0, whatsapp: 0 };
  for (const row of results) {
    const channel = row.channel || 'whatsapp';
    if (channel in totals) totals[channel] += Number(row.total || 0);
  }

  return Object.keys(totals).map((key) => ({
    key,
    label: CHANNEL_LABELS[key],
    value: totals[key],
    color: CHANNEL_COLORS[key]
  }));
}

export function classifyChannel(origem, origemDetalhe, raw) {
  const text = [
    origem,
    origemDetalhe,
    raw.source,
    raw.utm_source,
    raw.inboxName,
    raw.channel,
    raw.channel_type,
    raw.labels?.join?.(' ')
  ].filter(Boolean).join(' ').toLowerCase();

  if (text.includes('google')) return 'google';
  if (text.includes('meta') || text.includes('facebook') || text.includes('ads-meta') || text.includes('lead-facebook')) return 'meta';
  if (text.includes('instagram') || text.includes('insta')) return 'instagram';
  if (text.includes('site') || text.includes('website') || text.includes('web')) return 'site';
  return 'whatsapp';
}

function nextDay(dateOnly) {
  const date = new Date(`${dateOnly}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function buildCurrentYearMonths() {
  const formatter = new Intl.DateTimeFormat('pt-BR', { month: 'short' });
  const now = new Date();
  const months = [];

  for (let monthIndex = 0; monthIndex < 12; monthIndex += 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), monthIndex, 1));
    const month = date.toISOString().slice(0, 7);
    const label = formatter.format(date).replace('.', '');
    months.push({ month, monthLabel: label.charAt(0).toUpperCase() + label.slice(1) });
  }

  return months;
}
async function findMetrics(db, platform, range) {
  const filter = platform !== 'all' && platform !== 'organico';
  const sql = filter
    ? 'SELECT * FROM campaign_metrics WHERE date >= ? AND date <= ? AND platform = ? ORDER BY date ASC'
    : 'SELECT * FROM campaign_metrics WHERE date >= ? AND date <= ? ORDER BY date ASC';
  const statement = db.prepare(sql);
  const query = filter ? statement.bind(range.start, range.end, platform) : statement.bind(range.start, range.end);
  const { results } = await query.all();
  return platform === 'organico' ? [] : results;
}

async function findLeads(db, platform, range) {
  const endExclusive = nextDay(range.end);
  const sql = platform === 'all'
    ? 'SELECT * FROM leads WHERE created_at >= ? AND created_at < ? ORDER BY created_at DESC'
    : 'SELECT * FROM leads WHERE created_at >= ? AND created_at < ? AND origem = ? ORDER BY created_at DESC';
  const statement = db.prepare(sql);
  const query = platform === 'all'
    ? statement.bind(range.start, endExclusive)
    : statement.bind(range.start, endExclusive, platform);
  const { results } = await query.all();
  // Linhas cruas: as agregacoes (summary, funil) usam apenas colunas reais;
  // o mapLeadRow (que parseia raw_payload) roda so nas fatias retornadas.
  return results;
}

function parseJson(value) {
  try {
    return JSON.parse(value || '{}');
  } catch (_) {
    return {};
  }
}

export function mapLeadRow(row) {
  const { raw_payload, ...rest } = row;
  const raw = parseJson(raw_payload);

  return {
    ...rest,
    responded: Boolean(row.responded),
    nome: row.nome || raw.nome || null,
    telefone: row.telefone || raw.telefone || '',
    chatwoot_url: row.chatwoot_url || raw.link_whatsapp || raw.chatwoot_url || null,
    created_at: row.created_at || raw.created_at || raw.data || null,
    cidade: raw.cidade || null,
    estado: raw.estado || null,
    display_id: raw.id || row.external_id || row.id
  };
}

/**
 * Payload de ingestao de lead. Os campos alternativos existem porque n8n,
 * Chatwoot e o Supabase (via lead_meta_ads/lead_google_ads/lead_organico)
 * usam nomes diferentes para o mesmo dado - ver worker/src/supabaseLeads.js
 * para os mappers que produzem esse shape a partir de cada fonte.
 * @typedef {object} LeadIngestPayload
 * @property {string} [telefone] @property {string} [phone] @property {string} [whatsapp]
 * @property {string} [phone_number] @property {string} [contactPhone] @property {string} [wa_id]
 * @property {string} [nome] @property {string} [name] @property {string} [profile_name]
 * @property {string} [contactName] @property {string} [contact_name]
 * @property {string} [email]
 * @property {string} [origem] @property {string} [source] @property {string} [utm_source]
 * @property {string} [origem_detalhe] @property {string} [source_detail] @property {string} [platform_position]
 * @property {string} [status]
 * @property {string} [campanha_id] @property {string} [campaign_id] @property {{id?: string}} [campaign]
 * @property {string} [adset_id] @property {string} [ad_group_id] @property {{id?: string}} [adset]
 * @property {string} [ad_id] @property {{id?: string}} [ad]
 * @property {string|number} [chatwoot_conversation_id]
 * @property {string} [chatwoot_url]
 * @property {boolean} [responded] @property {boolean} [respondido]
 * @property {string} [external_id] @property {string} [message_id] @property {string|number} [chatwootMessageId]
 * @property {string} [conversation_id] @property {string} [leadgen_id] @property {string} [wamid] @property {string|number} [id]
 */

/** @param {LeadIngestPayload} payload */
export function normalizeLead(payload) {
  const rawPhone = String(payload.telefone || payload.phone || payload.whatsapp || payload.phone_number || payload.contactPhone || payload.wa_id || '').trim();
  const telefone = normalizePhoneBR(rawPhone);
  const origem = normalizePlatform(payload.origem || payload.source || payload.utm_source || 'organico');

  return {
    nome: payload.nome || payload.name || payload.profile_name || payload.contactName || payload.contact_name || null,
    telefone,
    email: payload.email || null,
    origem,
    origem_detalhe: payload.origem_detalhe || payload.source_detail || payload.platform_position || (origem === 'organico' ? 'WhatsApp' : null),
    status: payload.status || 'novo',
    campanha_id: payload.campanha_id || payload.campaign_id || payload.campaign?.id || null,
    adset_id: payload.adset_id || payload.ad_group_id || payload.adset?.id || null,
    ad_id: payload.ad_id || payload.ad?.id || null,
    chatwoot_conversation_id: payload.chatwoot_conversation_id || null,
    chatwoot_url: payload.chatwoot_url || null,
    responded: Boolean(payload.responded || payload.respondido),
    external_id: normalizeExternalId(
      payload.external_id ||
      payload.message_id ||
      payload.chatwootMessageId ||
      payload.chatwoot_conversation_id ||
      payload.conversation_id ||
      payload.leadgen_id ||
      payload.wamid ||
      payload.id
    )
  };
}

function normalizeExternalId(value) {
  const text = String(value || '').trim();
  return text || null;
}
/**
 * @typedef {object} MetricIngestPayload
 * @property {number|string} [impressions] @property {number|string} [impressoes]
 * @property {number|string} [clicks] @property {number|string} [cliques] @property {number|string} [clique_no_link]
 * @property {number|string} [reach] @property {number|string} [alcance]
 * @property {number|string} [spend] @property {number|string} [valor_usado]
 * @property {number|string} [conversions] @property {number|string} [conversas] @property {number|string} [lead]
 * @property {number|string} [revenue] @property {number|string} [receita]
 * @property {number|string} [frequency] @property {number|string} [frequencia]
 * @property {number|string} [cpc] @property {number|string} [custo_por_cliques]
 * @property {number|string} [cpm]
 * @property {number|string} [ctr]
 * @property {number|string} [cost_per_result] @property {number|string} [custo_por_resultado]
 * @property {string} [result_type] @property {string} [tipo_resultado]
 * @property {number|string} [roas] @property {Array<{value?: number|string}>} [purchase_roas] @property {Array<{value?: number|string}>} [website_purchase_roas]
 * @property {string} [platform] @property {string} [plataforma]
 * @property {string} [campaign_id] @property {string} [campanha_id] @property {string} [campanha_nome] @property {string} [cliente]
 * @property {string} [campaign_name] @property {string} [campanha]
 * @property {{id?: string, name?: string}} [campaign]
 * @property {string} [adset_id] @property {string} [ad_group_id] @property {string} [conjunto_id]
 * @property {string} [adset_name] @property {string} [conjunto_de_anuncio] @property {string} [conjunto_nome]
 * @property {{id?: string, name?: string}} [adset]
 * @property {string} [ad_group_name] @property {string} [tipo_campanha]
 * @property {string} [ad_id] @property {string} [anuncio_id]
 * @property {string} [ad_name] @property {string} [anuncio_nome] @property {string} [anuncio] @property {string} [criativo_nome]
 * @property {{id?: string, name?: string}} [ad]
 * @property {string} [keyword]
 * @property {string} [date] @property {string} [data_referencia] @property {string} [data_inicio]
 */

/** @param {MetricIngestPayload} payload */
export function normalizeMetric(payload) {
  const impressions = toNumber(payload.impressions || payload.impressoes || 0);
  const clicks = toNumber(payload.clicks || payload.cliques || payload.clique_no_link || 0);
  const reach = toNumber(payload.reach || payload.alcance || 0);
  const spend = toNumber(payload.spend || payload.valor_usado || 0);
  const conversions = toNumber(payload.conversions || payload.conversas || payload.lead || 0);
  const revenue = toNumber(payload.revenue || payload.receita || 0);

  return {
    platform: normalizePlatform(payload.platform || payload.plataforma),
    campaign_id: payload.campaign_id || payload.campanha_id || payload.campaign?.id || payload.campanha_nome || payload.cliente,
    campaign_name: payload.campaign_name || payload.campanha_nome || payload.campaign?.name || payload.campanha || payload.cliente || null,
    adset_id: payload.adset_id || payload.ad_group_id || payload.adset?.id || payload.conjunto_id || '',
    adset_name: payload.adset_name || payload.adset?.name || payload.conjunto_de_anuncio || payload.conjunto_nome || null,
    ad_group_name: payload.ad_group_name || payload.tipo_campanha || null,
    ad_id: payload.ad_id || payload.ad?.id || payload.anuncio_id || '',
    ad_name: payload.ad_name || payload.ad?.name || payload.anuncio_nome || payload.anuncio || payload.criativo_nome || null,
    keyword: payload.keyword || '',
    impressions,
    reach,
    frequency: toNumber(payload.frequency || payload.frequencia || 0),
    clicks,
    spend,
    cpc: toNumber(payload.cpc || payload.custo_por_cliques || (clicks ? spend / clicks : 0)),
    cpm: toNumber(payload.cpm || (impressions ? (spend / impressions) * 1000 : 0)),
    ctr: toNumber(payload.ctr || (impressions ? (clicks / impressions) * 100 : 0)),
    conversions,
    cost_per_result: toNumber(payload.cost_per_result || payload.custo_por_resultado || (conversions ? spend / conversions : 0)),
    result_type: payload.result_type || payload.tipo_resultado || null,
    revenue,
    roas: toNumber(payload.roas || payload.purchase_roas?.[0]?.value || payload.website_purchase_roas?.[0]?.value || (spend ? revenue / spend : 0)),
    date: String(payload.date || payload.data_referencia || payload.data_inicio || '').slice(0, 10)
  };
}

function normalizePlatform(value) {
  const text = String(value || '').toLowerCase();
  if (text.includes('facebook') || text.includes('instagram') || text.includes('meta')) return 'meta';
  if (text.includes('google')) return 'google';
  return 'organico';
}

function normalizeTimestamp(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}






