import { buildEvolution, buildFunnel, buildTopAds, calculateSummary, getDateRange } from './metrics.js';

export async function getDashboard(db, filters) {
  const range = getDateRange(filters);
  const [metrics, leads, acquisitionMonthly, acquisitionChannels] = await Promise.all([
    findMetrics(db, filters.platform, range),
    findLeads(db, filters.platform, range),
    findAcquisitionMonthly(db),
    findAcquisitionChannels(db, range)
  ]);

  return {
    updatedAt: new Date().toISOString(),
    filters: { ...filters, ...range },
    setupWarnings: [],
    summary: calculateSummary(metrics, leads),
    evolution: buildEvolution(metrics),
    funnel: buildFunnel(metrics, leads),
    acquisitionMonthly,
    acquisitionChannels,
    topAds: {
      meta: buildTopAds(metrics, 'meta'),
      google: buildGoogleLeadTopAds(leads)
    },
    recentLeads: leads.slice(0, 8),
    organicLeads: leads.filter((lead) => lead.origem === 'organico').slice(0, 25),
    leads: leads.slice(0, 100)
  };
}

function buildGoogleLeadTopAds(leads) {
  const groups = new Map();

  for (const lead of leads.filter((item) => item.origem === 'google')) {
    const raw = parseJson(lead.raw_payload);
    const campaign = cleanUtm(raw.utm_campaing || raw.utm_campaign || lead.campanha_id) || 'Campanha sem nome';
    const objective = cleanUtm(raw.utm_source || lead.origem_detalhe) || '-';
    const group = cleanUtm(raw.utm_medium || lead.adset_id) || '-';
    const ad = cleanUtm(raw.utm_content || lead.ad_id) || '-';
    const keyword = cleanUtm(raw.utm_term || raw.keyword) || '-';
    const key = [campaign, objective, group, ad, keyword].join('|');
    const current = groups.get(key) || {
      platform: 'google',
      campaign,
      objective,
      group,
      ad,
      keyword,
      ctr: 0,
      cpc: 0,
      cpl: 0,
      conversations: 0,
      roas: 0
    };

    current.conversations += 1;
    groups.set(key, current);
  }

  return [...groups.values()]
    .sort((first, second) => second.conversations - first.conversations || first.campaign.localeCompare(second.campaign))
    .slice(0, 10);
}

function cleanUtm(value) {
  const text = String(value || '').trim();
  if (!text || text.toLowerCase() === 'empty') return '';
  return text;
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
  const validStatuses = ['novo', 'atendido', 'qualificado', 'agendado', 'convertido', 'perdido'];
  if (!validStatuses.includes(status)) {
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

  const statement = db.prepare(`
    INSERT INTO leads (
      id, nome, telefone, email, origem, origem_detalhe, status,
      campanha_id, adset_id, ad_id, chatwoot_conversation_id, chatwoot_url,
      responded, external_id, raw_payload, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
      raw_payload = excluded.raw_payload,
      updated_at = excluded.updated_at
  `).bind(
    id, lead.nome, lead.telefone, lead.email, lead.origem, lead.origem_detalhe, lead.status,
    lead.campanha_id, lead.adset_id, lead.ad_id, lead.chatwoot_conversation_id, lead.chatwoot_url,
    lead.responded ? 1 : 0, lead.external_id, JSON.stringify(payload), createdAt, now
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

  const statement = db.prepare(`
    INSERT INTO campaign_metrics (
      id, platform, campaign_id, campaign_name, adset_id, adset_name,
      ad_group_name, ad_id, ad_name, keyword, impressions, reach, frequency, clicks, spend,
      cpc, cpm, ctr, conversions, cost_per_result, result_type, revenue, roas, date, raw_payload, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
      raw_payload = excluded.raw_payload,
      updated_at = excluded.updated_at
  `).bind(
    id, metric.platform, metric.campaign_id, metric.campaign_name, metric.adset_id, metric.adset_name,
    metric.ad_group_name, metric.ad_id, metric.ad_name, metric.keyword, metric.impressions, metric.reach, metric.frequency, metric.clicks,
    metric.spend, metric.cpc, metric.cpm, metric.ctr, metric.conversions, metric.cost_per_result, metric.result_type, metric.revenue, metric.roas, metric.date,
    JSON.stringify(payload), now, now
  );

  return { statement, row: metric };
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
  const startMonth = months[0].month;
  const { results } = await db
    .prepare(`
      SELECT substr(created_at, 1, 7) AS month, origem, origem_detalhe, raw_payload, COUNT(*) AS total
      FROM leads
      WHERE substr(created_at, 1, 7) >= ?
      GROUP BY month, origem, origem_detalhe, raw_payload
      ORDER BY month ASC
    `)
    .bind(startMonth)
    .all();

  const byMonth = new Map(months.map((item) => [item.month, { ...item, meta: 0, google: 0, site: 0, instagram: 0, whatsapp: 0 }]));

  for (const row of results) {
    const current = byMonth.get(row.month);
    if (!current) continue;
    const channel = getAcquisitionChannel(row);
    current[channel] += Number(row.total || 0);
  }

  return [...byMonth.values()];
}

async function findAcquisitionChannels(db, range) {
  const { results } = await db
    .prepare(`
      SELECT origem, origem_detalhe, raw_payload, COUNT(*) AS total
      FROM leads
      WHERE substr(created_at, 1, 10) >= ? AND substr(created_at, 1, 10) <= ?
      GROUP BY origem, origem_detalhe, raw_payload
    `)
    .bind(range.start, range.end)
    .all();

  const totals = { meta: 0, google: 0, site: 0, instagram: 0, whatsapp: 0 };
  for (const row of results) {
    totals[getAcquisitionChannel(row)] += Number(row.total || 0);
  }

  return [
    { key: 'meta', label: 'Meta Ads', value: totals.meta, color: '#5B35B5' },
    { key: 'google', label: 'Google Ads', value: totals.google, color: '#4285F4' },
    { key: 'site', label: 'Site', value: totals.site, color: '#00BFA5' },
    { key: 'instagram', label: 'Instagram', value: totals.instagram, color: '#E040A0' },
    { key: 'whatsapp', label: 'WhatsApp', value: totals.whatsapp, color: '#25D366' }
  ];
}

function getAcquisitionChannel(row) {
  const raw = parseJson(row.raw_payload);
  const text = [
    row.origem,
    row.origem_detalhe,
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
  const sql = platform === 'all'
    ? 'SELECT * FROM leads WHERE substr(created_at, 1, 10) >= ? AND substr(created_at, 1, 10) <= ? ORDER BY created_at DESC'
    : 'SELECT * FROM leads WHERE substr(created_at, 1, 10) >= ? AND substr(created_at, 1, 10) <= ? AND origem = ? ORDER BY created_at DESC';
  const statement = db.prepare(sql);
  const query = platform === 'all'
    ? statement.bind(range.start, range.end)
    : statement.bind(range.start, range.end, platform);
  const { results } = await query.all();
  return results.map(mapLeadRow);
}

function parseJson(value) {
  try {
    return JSON.parse(value || '{}');
  } catch (_) {
    return {};
  }
}

function mapLeadRow(row) {
  return { ...row, responded: Boolean(row.responded) };
}

function normalizeLead(payload) {
  const rawPhone = String(payload.telefone || payload.phone || payload.whatsapp || payload.phone_number || payload.contactPhone || payload.wa_id || '').trim();
  const phone = rawPhone.replace(/\D/g, '');
  const telefone = phone ? (phone.length === 11 && !phone.startsWith('55') ? `55${phone}` : phone) : rawPhone;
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
function normalizeMetric(payload) {
  const impressions = Number(payload.impressions || payload.impressoes || 0);
  const clicks = Number(payload.clicks || payload.cliques || payload.clique_no_link || 0);
  const reach = Number(payload.reach || payload.alcance || 0);
  const spend = Number(payload.spend || payload.valor_usado || 0);
  const conversions = Number(payload.conversions || payload.conversas || payload.lead || 0);
  const revenue = Number(payload.revenue || payload.receita || 0);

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
    frequency: Number(payload.frequency || payload.frequencia || 0),
    clicks,
    spend,
    cpc: Number(payload.cpc || payload.custo_por_cliques || (clicks ? spend / clicks : 0)),
    cpm: Number(payload.cpm || (impressions ? (spend / impressions) * 1000 : 0)),
    ctr: Number(payload.ctr || (impressions ? (clicks / impressions) * 100 : 0)),
    conversions,
    cost_per_result: Number(payload.cost_per_result || payload.custo_por_resultado || (conversions ? spend / conversions : 0)),
    result_type: payload.result_type || payload.tipo_resultado || null,
    revenue,
    roas: toNumber(payload.roas || payload.purchase_roas?.[0]?.value || payload.website_purchase_roas?.[0]?.value || (spend ? revenue / spend : 0)),
    date: String(payload.date || payload.data_referencia || payload.data_inicio || '').slice(0, 10)
  };
}

function getActionValue(actions, actionTypes) {
  if (!Array.isArray(actions)) return 0;
  return actions
    .filter((action) => actionTypes.includes(action.action_type))
    .reduce((total, action) => total + toNumber(action.value), 0);
}

function toNumber(value) {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value === 'number') return value;
  return Number(String(value).replace(',', '.')) || 0;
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

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}






