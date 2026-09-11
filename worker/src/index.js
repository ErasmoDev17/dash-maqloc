import * as Sentry from '@sentry/cloudflare';
import { fetchMetaAdMetrics, getMetaDateRange } from './metaAds.js';
import { eraseLead, getDashboard, getMetaSyncLogs, getRecentLeads, insertMetaSyncLog, prepareMetricUpsert, runBatched, updateLeadStatus, upsertLead, upsertMetric } from './repository.js';
import { syncSupabaseLeads } from './supabaseLeads.js';
import { syncChatwootRevenue } from './chatwootRevenue.js';
import { backupD1 } from './backup.js';
import { sendSyncFailureAlert } from './alerts.js';
import { reconcileSupabaseD1 } from './reconciliation.js';
import { fetchWithRetry } from './fetchWithRetry.js';
import { leadIngestSchema, metricIngestSchema, readValidatedJson } from './validation.js';
import { dateOnlyDaysAgo, endOfDayInstant, startOfDayInstant, todayDateOnly } from '../../shared/date.js';
import { phoneKeyBR } from '../../shared/phone.js';
import { httpError } from './utils.js';

const REQUIRED_SECRETS = [
  'CHATWOOT_API_ACCESS_TOKEN',
  'INGEST_API_TOKEN',
  'META_ACCESS_TOKEN',
  'META_SYNC_TOKEN',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SYNC_TOKEN',
  'CLOUDFLARE_API_TOKEN',
  'RESEND_API_KEY'
];

const AUTHENTICATED_EMAILS = [
  'erasmoads17@gmail.com',
  'joelma.bezerra@maqloc.com.br',
  'f.felipe1411@gmail.com',
  'alisson@maqloc.com.br',
  'gustavobarbosa@leadlandagency.com'
];

const D1_BACKUP_CRON = '0 5 * * *';
// Roda a cada 30 min (xx:00 e xx:30 UTC); o valor de venda do Chatwoot e
// sincronizado em toda execucao, o sync de leads do Supabase so nos horarios
// abaixo (evita multiplicar a carga externa no Supabase sem necessidade, ja
// que leads novos nao chegam a esse ritmo).
const CHATWOOT_REVENUE_CRON = '*/30 * * * *';
const SUPABASE_SYNC_HOURS = [8, 14, 21];
const SUPABASE_SYNC_MINUTE = 30;
const RECONCILIATION_CRON = '0 6 * * *';
const LOG_RETENTION_DAYS = 90;

const DASHBOARD_CACHE_TTL_MS = 60000;
const DASHBOARD_CACHE_MAX_ENTRIES = 50;
const dashboardCache = new Map();

const CHATWOOT_PHONES_TTL_MS = 60000;
let chatwootPhonesCache = { keys: null, expiresAt: 0 };

/**
 * Busca (com cache de 60s) as chaves de telefone (phoneKeyBR) dos contatos
 * das conversas do Chatwoot, usadas no funil de leads por canal. Retorna
 * null quando o Chatwoot nao esta configurado ou indisponivel.
 */
async function getChatwootPhoneKeys(env) {
  if (!env.CHATWOOT_BASE_URL || !env.CHATWOOT_ACCOUNT_ID || !env.CHATWOOT_API_ACCESS_TOKEN) return null;

  const now = Date.now();
  if (chatwootPhonesCache.expiresAt > now) return chatwootPhonesCache.keys;

  try {
    const headers = { api_access_token: env.CHATWOOT_API_ACCESS_TOKEN };
    const base = `${env.CHATWOOT_BASE_URL}/api/v1/accounts/${env.CHATWOOT_ACCOUNT_ID}`;
    const [openRaw, resolvedRaw] = await Promise.all([
      fetchAllPages(buildChatwootConversationUrl(base, 'open'), headers, 12),
      fetchAllPages(buildChatwootConversationUrl(base, 'resolved'), headers, 12)
    ]);

    const keys = new Set();
    for (const conversation of [...(openRaw || []), ...(resolvedRaw || [])]) {
      const key = phoneKeyBR(conversation.meta?.sender?.phone_number);
      if (key) keys.add(key);
    }

    chatwootPhonesCache = { keys, expiresAt: now + CHATWOOT_PHONES_TTL_MS };
    return keys;
  } catch (_) {
    return chatwootPhonesCache.keys;
  }
}

async function getCachedDashboard(db, filters, chatwootPhoneKeys = null) {
  const key = JSON.stringify(filters);
  const cached = dashboardCache.get(key);
  const now = Date.now();

  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const data = await getDashboard(db, filters, chatwootPhoneKeys);

  if (dashboardCache.size >= DASHBOARD_CACHE_MAX_ENTRIES) {
    dashboardCache.clear();
  }
  dashboardCache.set(key, { data, expiresAt: now + DASHBOARD_CACHE_TTL_MS });

  return data;
}

export default Sentry.withSentry(
  (env) => ({ dsn: env.SENTRY_DSN, tracesSampleRate: 0.1 }),
  {
  async scheduled(controller, env, ctx) {
    if (controller.cron === D1_BACKUP_CRON) {
      ctx.waitUntil(runD1Backup(env));
      ctx.waitUntil(runLogRetention(env));
      return;
    }
    if (controller.cron === CHATWOOT_REVENUE_CRON) {
      ctx.waitUntil(runChatwootRevenueSync(env));
      const scheduled = new Date(controller.scheduledTime);
      if (scheduled.getUTCMinutes() === SUPABASE_SYNC_MINUTE && SUPABASE_SYNC_HOURS.includes(scheduled.getUTCHours())) {
        ctx.waitUntil(runSupabaseSync(env));
      }
      return;
    }
    if (controller.cron === RECONCILIATION_CRON) {
      ctx.waitUntil(runReconciliation(env));
      return;
    }
    ctx.waitUntil(syncMetaMetrics(env, { scheduledTime: controller.scheduledTime }));
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    const corsOrigin = getCorsOrigin(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: corsOrigin ? 204 : 403, headers: corsHeaders(corsOrigin) });
    }

    try {
      if (request.method === 'GET' && url.pathname === '/api/health') {
        return await handleHealthCheck(env, corsOrigin);
      }

      if (request.method === 'GET' && url.pathname === '/api/dashboard') {
        await assertRateLimit(request, env.RATE_LIMITER_DASHBOARD);
        await assertHumanAccess(request, env);
        const filters = {
          period: url.searchParams.get('period') || '7d',
          platform: url.searchParams.get('platform') || 'all',
          startDate: url.searchParams.get('startDate'),
          endDate: url.searchParams.get('endDate')
        };
        return json(await getCachedDashboard(env.DB, filters, await getChatwootPhoneKeys(env)), 200, corsOrigin);
      }

      if (request.method === 'GET' && url.pathname === '/api/leads/recent') {
        await assertHumanAccess(request, env);
        return json(await getRecentLeads(env.DB), 200, corsOrigin);
      }

      if (request.method === 'PATCH' && /^\/api\/leads\/[^/]+\/status$/.test(url.pathname)) {
        await assertHumanAccess(request, env);
        const id = decodeURIComponent(url.pathname.split('/')[3]);
        const body = await request.json();
        return json(await updateLeadStatus(env.DB, id, body.status), 200, corsOrigin);
      }

      if (request.method === 'PATCH' && /^\/api\/leads\/[^/]+\/erase$/.test(url.pathname)) {
        await assertHumanAccess(request, env);
        const id = decodeURIComponent(url.pathname.split('/')[3]);
        return json(await eraseLead(env.DB, id), 200, corsOrigin);
      }

      if (request.method === 'GET' && url.pathname === '/api/chatwoot/conversations') {
        await assertHumanAccess(request, env);
        return json(await getChatwootConversations(env, {
          inboxId: url.searchParams.get('inboxId'),
          period: url.searchParams.get('period') || 'today',
          startDate: url.searchParams.get('startDate'),
          endDate: url.searchParams.get('endDate')
        }), 200, corsOrigin);
      }

      if (request.method === 'GET' && url.pathname === '/api/meta/sync/logs') {
        await assertHumanAccess(request, env);
        return json({ ok: true, logs: await getMetaSyncLogs(env.DB, url.searchParams.get('limit')) }, 200, corsOrigin);
      }

      if (request.method === 'POST' && (url.pathname === '/api/meta/sync' || url.pathname === '/api/sync/trigger')) {
        await assertRateLimit(request, env.RATE_LIMITER_SYNC);
        await assertMetaSyncAccess(request, env);
        const result = await syncMetaMetrics(env, {
          startDate: url.searchParams.get('startDate'),
          endDate: url.searchParams.get('endDate')
        });

        return json(result, 200, corsOrigin);
      }

      if (request.method === 'POST' && url.pathname === '/api/supabase/leads/sync') {
        await assertRateLimit(request, env.RATE_LIMITER_SYNC);
        await assertSupabaseSyncAccess(request, env);
        const result = await syncSupabaseLeads(env, {
          startDate: url.searchParams.get('startDate'),
          endDate: url.searchParams.get('endDate')
        });

        return json(result, 200, corsOrigin);
      }

      if (request.method === 'POST' && url.pathname === '/api/chatwoot/revenue/sync') {
        await assertRateLimit(request, env.RATE_LIMITER_SYNC);
        await assertSupabaseSyncAccess(request, env);
        const result = await runChatwootRevenueSync(env, { mode: 'manual' });

        return json(result, 200, corsOrigin);
      }

      if (request.method === 'POST' && url.pathname === '/api/ingest/n8n/lead') {
        await assertRateLimit(request, env.RATE_LIMITER_INGEST);
        assertIngestAuthorization(request, env);
        const payload = await readValidatedJson(request, leadIngestSchema);
        return json(await upsertLead(env.DB, payload), 201, corsOrigin);
      }

      if (request.method === 'POST' && url.pathname === '/api/ingest/n8n/metric') {
        await assertRateLimit(request, env.RATE_LIMITER_INGEST);
        assertIngestAuthorization(request, env);
        const payload = await readValidatedJson(request, metricIngestSchema);
        return json(await upsertMetric(env.DB, payload), 201, corsOrigin);
      }

      return json({ ok: false, message: 'Rota nao encontrada.' }, 404, corsOrigin);
    } catch (error) {
      if (!error.status || error.status >= 500) {
        Sentry.captureException(error);
      }
      return json({ ok: false, message: error.message || 'Erro interno.' }, error.status || 500, corsOrigin);
    }
  }
  }
);

async function syncMetaMetrics(env, options = {}) {
  const startedAt = Date.now();
  const mode = options.scheduledTime ? 'scheduled' : 'manual';
  let range = null;

  try {
    range = getMetaDateRange(options);
    const metrics = await fetchMetaAdMetrics(env, { startDate: range.since, endDate: range.until });
    const prepared = metrics.map((metric) => prepareMetricUpsert(env.DB, metric));
    const results = await runBatched(env.DB, prepared);
    const savedCount = results.filter((item) => item.ok).length;

    const result = {
      ok: true,
      source: 'meta',
      mode,
      synced: savedCount,
      dateRange: range,
      scheduledTime: options.scheduledTime || null
    };

    await safeInsertMetaSyncLog(env.DB, {
      source: 'meta',
      mode,
      status: 'success',
      start_date: range.since,
      end_date: range.until,
      synced: savedCount,
      duration_ms: Date.now() - startedAt,
      raw_payload: result
    });

    return result;
  } catch (error) {
    await safeInsertMetaSyncLog(env.DB, {
      source: 'meta',
      mode,
      status: 'error',
      start_date: range?.since || options.startDate || null,
      end_date: range?.until || options.endDate || null,
      synced: 0,
      duration_ms: Date.now() - startedAt,
      message: error.message || 'Erro ao sincronizar Meta Ads.',
      raw_payload: { scheduledTime: options.scheduledTime || null }
    });
    await sendSyncFailureAlert(env, { source: 'meta', message: error.message || 'Erro ao sincronizar Meta Ads.' });
    throw error;
  }
}

async function runSupabaseSync(env) {
  const startedAt = Date.now();
  const options = {
    startDate: dateOnlyDaysAgo(1),
    endDate: todayDateOnly()
  };

  try {
    const result = await syncSupabaseLeads(env, options);

    await safeInsertMetaSyncLog(env.DB, {
      source: 'supabase',
      mode: 'scheduled',
      status: 'success',
      start_date: options.startDate,
      end_date: options.endDate,
      synced: result.synced,
      duration_ms: Date.now() - startedAt,
      raw_payload: result
    });

    const rowErrors = [...result.tables, ...result.metricsTables]
      .flatMap((table) => table.errors.map((error) => `${table.table} (id ${error.id}): ${error.message}`));

    if (rowErrors.length > 0) {
      await sendSyncFailureAlert(env, {
        source: 'supabase (linhas com erro)',
        message: rowErrors.join('\n')
      });
    }

    return result;
  } catch (error) {
    await safeInsertMetaSyncLog(env.DB, {
      source: 'supabase',
      mode: 'scheduled',
      status: 'error',
      start_date: options.startDate,
      end_date: options.endDate,
      synced: 0,
      duration_ms: Date.now() - startedAt,
      message: error.message || 'Erro ao sincronizar dados do Supabase.'
    });
    await sendSyncFailureAlert(env, { source: 'supabase', message: error.message || 'Erro ao sincronizar dados do Supabase.' });
    throw error;
  }
}

async function runChatwootRevenueSync(env, options = {}) {
  const startedAt = Date.now();
  const mode = options.mode || 'scheduled';

  try {
    const result = await syncChatwootRevenue(env);

    await safeInsertMetaSyncLog(env.DB, {
      source: 'chatwoot-revenue',
      mode,
      status: 'success',
      synced: result.matched,
      duration_ms: Date.now() - startedAt,
      raw_payload: result
    });

    return result;
  } catch (error) {
    await safeInsertMetaSyncLog(env.DB, {
      source: 'chatwoot-revenue',
      mode,
      status: 'error',
      synced: 0,
      duration_ms: Date.now() - startedAt,
      message: error.message || 'Erro ao sincronizar valor de venda do Chatwoot.'
    });
    await sendSyncFailureAlert(env, { source: 'chatwoot-revenue', message: error.message || 'Erro ao sincronizar valor de venda do Chatwoot.' });
    throw error;
  }
}

async function runLogRetention(env) {
  const startedAt = Date.now();
  const cutoff = `${dateOnlyDaysAgo(LOG_RETENTION_DAYS)}T00:00:00.000Z`;

  try {
    const result = await env.DB.prepare('DELETE FROM meta_sync_logs WHERE created_at < ?').bind(cutoff).run();
    const deleted = result.meta.changes || 0;

    await safeInsertMetaSyncLog(env.DB, {
      source: 'log-retention',
      mode: 'scheduled',
      status: 'success',
      synced: deleted,
      duration_ms: Date.now() - startedAt,
      raw_payload: { deleted, cutoff, retentionDays: LOG_RETENTION_DAYS }
    });

    return { deleted, cutoff };
  } catch (error) {
    await safeInsertMetaSyncLog(env.DB, {
      source: 'log-retention',
      mode: 'scheduled',
      status: 'error',
      synced: 0,
      duration_ms: Date.now() - startedAt,
      message: error.message || 'Erro ao limpar meta_sync_logs antigos.'
    });
    await sendSyncFailureAlert(env, { source: 'log-retention', message: error.message || 'Erro ao limpar meta_sync_logs antigos.' });
    throw error;
  }
}

async function runReconciliation(env) {
  const startedAt = Date.now();

  try {
    const result = await reconcileSupabaseD1(env);

    await safeInsertMetaSyncLog(env.DB, {
      source: 'reconciliation',
      mode: 'scheduled',
      status: 'success',
      synced: result.divergences.length,
      duration_ms: Date.now() - startedAt,
      raw_payload: result
    });

    return result;
  } catch (error) {
    await safeInsertMetaSyncLog(env.DB, {
      source: 'reconciliation',
      mode: 'scheduled',
      status: 'error',
      synced: 0,
      duration_ms: Date.now() - startedAt,
      message: error.message || 'Erro ao reconciliar Supabase e D1.'
    });
    await sendSyncFailureAlert(env, { source: 'reconciliation', message: error.message || 'Erro ao reconciliar Supabase e D1.' });
    throw error;
  }
}

async function runD1Backup(env) {
  const startedAt = Date.now();

  try {
    const result = await backupD1(env);

    await safeInsertMetaSyncLog(env.DB, {
      source: 'd1_backup',
      mode: 'scheduled',
      status: 'success',
      synced: 1,
      duration_ms: Date.now() - startedAt,
      raw_payload: result
    });

    return result;
  } catch (error) {
    await safeInsertMetaSyncLog(env.DB, {
      source: 'd1_backup',
      mode: 'scheduled',
      status: 'error',
      synced: 0,
      duration_ms: Date.now() - startedAt,
      message: error.message || 'Erro ao fazer backup do D1.'
    });
    await sendSyncFailureAlert(env, { source: 'd1_backup', message: error.message || 'Erro ao fazer backup do D1.' });
    throw error;
  }
}

async function safeInsertMetaSyncLog(db, payload) {
  try {
    await insertMetaSyncLog(db, payload);
  } catch (_) {
    // O log nao deve impedir a sincronizacao caso a migration ainda nao tenha sido aplicada.
  }
}

export async function handleHealthCheck(env, corsOrigin) {
  const missingSecrets = REQUIRED_SECRETS.filter((key) => !env[key]);

  let databaseOk = false;
  let databaseError;
  try {
    await env.DB.prepare('SELECT 1').first();
    databaseOk = true;
  } catch (error) {
    databaseError = error.message || 'Erro desconhecido ao consultar o D1.';
  }

  const ok = databaseOk && missingSecrets.length === 0;

  return json({
    ok,
    service: 'dash-maqloc-worker',
    database: databaseOk ? 'd1' : 'error',
    ...(databaseError ? { databaseError } : {}),
    ...(missingSecrets.length ? { missingSecrets } : {})
  }, ok ? 200 : 503, corsOrigin);
}

async function getChatwootConversations(env, filters = {}) {
  if (!env.CHATWOOT_BASE_URL || !env.CHATWOOT_ACCOUNT_ID || !env.CHATWOOT_API_ACCESS_TOKEN) {
    return { configured: false, conversations: [], inboxes: [] };
  }

  const headers = { api_access_token: env.CHATWOOT_API_ACCESS_TOKEN };

  const base = `${env.CHATWOOT_BASE_URL}/api/v1/accounts/${env.CHATWOOT_ACCOUNT_ID}`;
  const range = getChatwootDateRange(filters);

  const [openRaw, resolvedRaw, inboxResult] = await Promise.all([
    fetchAllPages(buildChatwootConversationUrl(base, 'open', filters.inboxId), headers, 12),
    fetchAllPages(buildChatwootConversationUrl(base, 'resolved', filters.inboxId), headers, 12),
    fetch(`${base}/inboxes`, { headers }).then((r) => r.ok ? r.json() : { payload: [] })
  ]);

  if (openRaw === null) {
    const error = new Error('Chatwoot nao respondeu a requisicao de conversas.');
    error.status = 502;
    throw error;
  }

  const rawInboxes = Array.isArray(inboxResult) ? inboxResult : (inboxResult.payload || inboxResult.data?.payload || []);
  const inboxes = rawInboxes.map((inbox) => ({ id: inbox.id, name: inbox.name, channelType: inbox.channel_type }));

  const allRaw = [...(openRaw || []), ...(resolvedRaw || [])].sort(
    (a, b) => (b.last_activity_at || 0) - (a.last_activity_at || 0)
  );

  const conversations = allRaw.map((conversation) => ({
    id: conversation.id,
    inboxId: conversation.inbox_id,
    inboxName: inboxes.find((inbox) => inbox.id === conversation.inbox_id)?.name || '',
    status: conversation.status,
    unreadCount: conversation.unread_count,
    contactName: conversation.meta?.sender?.name,
    contactPhone: conversation.meta?.sender?.phone_number,
    assigneeName: conversation.meta?.assignee?.name || null,
    labels: Array.isArray(conversation.labels) ? conversation.labels : [],
    url: `${env.CHATWOOT_BASE_URL}/app/accounts/${env.CHATWOOT_ACCOUNT_ID}/conversations/${conversation.id}`,
    lastActivityAt: conversation.last_activity_at
  })).filter(isCustomerConversation).filter((conversation) => isConversationInRange(conversation, range));

  return { configured: true, conversations, inboxes, filters: { ...filters, ...range } };
}

/**
 * @param {{ period?: string, startDate?: string, endDate?: string }} [filters]
 */
function getChatwootDateRange({ period = 'today', startDate, endDate } = {}) {
  if (period === 'custom' && startDate && endDate) {
    return { startDate, endDate, startTime: startOfDayInstant(startDate).getTime(), endTime: endOfDayInstant(endDate).getTime() };
  }

  if (period === 'yesterday') {
    const date = dateOnlyDaysAgo(1);
    return { startDate: date, endDate: date, startTime: startOfDayInstant(date).getTime(), endTime: endOfDayInstant(date).getTime() };
  }

  const days = period === '30d' ? 29 : period === '7d' ? 6 : 0;
  const start = dateOnlyDaysAgo(days);
  const end = todayDateOnly();

  return { startDate: start, endDate: end, startTime: startOfDayInstant(start).getTime(), endTime: endOfDayInstant(end).getTime() };
}

function isConversationInRange(conversation, range) {
  if (!conversation.lastActivityAt) return true;
  const activityTime = toTimestamp(conversation.lastActivityAt);
  if (!activityTime) return true;
  return activityTime >= range.startTime && activityTime <= range.endTime;
}

function toTimestamp(value) {
  const numeric = Number(value);
  if (Number.isFinite(numeric) && String(value).length <= 10) return numeric * 1000;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

function buildChatwootConversationUrl(base, status, inboxId) {
  const url = new URL(`${base}/conversations`);
  url.searchParams.set('status', status);
  if (inboxId) url.searchParams.set('inbox_id', inboxId);
  return url.toString();
}

function isCustomerConversation(conversation) {
  const contactName = normalizeContactText(conversation.contactName);
  const phoneDigits = String(conversation.contactPhone || '').replace(/\D/g, '');

  if (!conversation.contactName && !conversation.contactPhone) return false;
  if (contactName === 'evolutionapi' || (contactName.includes('evolution') && contactName.includes('api'))) return false;
  if (phoneDigits && phoneDigits.length < 10) return false;

  return true;
}

function normalizeContactText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '')
    .trim();
}

async function fetchAllPages(url, headers, maxPages = 12) {
  const all = [];
  for (let page = 1; page <= maxPages; page++) {
    const separator = url.includes('?') ? '&' : '?';
    const response = await fetchWithRetry(`${url}${separator}page=${page}`, { headers });
    if (!response.ok) return page === 1 ? null : all;
    const data = await response.json();
    const payload = data.data?.payload || data.payload || [];
    all.push(...payload);
    if (payload.length < 25) break;
  }
  return all;
}

async function assertHumanAccess(request, env) {
  const payload = await assertCloudflareAccess(request, env);
  if (!payload || !isAccessRequired(env)) return;

  const email = String(payload.email || '').toLowerCase();
  const allowedEmails = getAllowedEmails(env);
  if (!email || !allowedEmails.includes(email)) {
    throw httpError(403, 'E-mail nao autorizado no dashboard.');
  }
}

async function assertSupabaseSyncAccess(request, env) {
  const payload = await assertCloudflareAccess(request, env);

  if (payload?.email && isAccessRequired(env)) {
    const email = String(payload.email || '').toLowerCase();
    if (!getAllowedEmails(env).includes(email)) {
      throw httpError(403, 'E-mail nao autorizado para sincronizar leads do Supabase.');
    }
    return;
  }

  if (payload && isAccessRequired(env)) {
    assertSupabaseSyncAuthorization(request, env);
    return;
  }

  assertSupabaseSyncAuthorization(request, env);
}
async function assertMetaSyncAccess(request, env) {
  const payload = await assertCloudflareAccess(request, env);

  if (payload?.email && isAccessRequired(env)) {
    const email = String(payload.email || '').toLowerCase();
    if (!getAllowedEmails(env).includes(email)) {
      throw httpError(403, 'E-mail nao autorizado para sincronizar Meta Ads.');
    }
    return;
  }

  if (payload && isAccessRequired(env)) {
    assertMetaSyncAuthorization(request, env);
    return;
  }

  assertMetaSyncAuthorization(request, env);
}

async function assertCloudflareAccess(request, env) {
  if (!isAccessRequired(env)) return null;

  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) {
    throw httpError(401, 'Cloudflare Access obrigatorio.');
  }

  if (!env.ACCESS_AUD || !env.ACCESS_JWKS_URL) {
    throw httpError(500, 'ACCESS_AUD e ACCESS_JWKS_URL precisam estar configurados no Worker.');
  }

  return verifyAccessJwt(token, env.ACCESS_AUD, env.ACCESS_JWKS_URL);
}

async function verifyAccessJwt(token, audience, jwksUrl) {
  const parts = token.split('.');
  if (parts.length !== 3) throw httpError(401, 'JWT do Access invalido.');

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  const header = JSON.parse(base64UrlDecodeToString(encodedHeader));
  const payload = JSON.parse(base64UrlDecodeToString(encodedPayload));

  if (header.alg !== 'RS256' || !header.kid) throw httpError(401, 'JWT do Access sem assinatura suportada.');
  if (!isAudienceValid(payload.aud, audience)) throw httpError(403, 'Audience do Access invalida.');

  const now = Math.floor(Date.now() / 1000);
  if (payload.exp && payload.exp < now) throw httpError(401, 'JWT do Access expirado.');
  if (payload.nbf && payload.nbf > now) throw httpError(401, 'JWT do Access ainda nao valido.');

  const jwks = await getJwks(jwksUrl);
  const jwk = jwks.find((key) => key.kid === header.kid);
  if (!jwk) throw httpError(401, 'Chave do Access nao encontrada.');

  const key = await getCryptoKey(jwk);

  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    key,
    base64UrlToUint8Array(encodedSignature),
    new TextEncoder().encode(`${encodedHeader}.${encodedPayload}`)
  );

  if (!valid) throw httpError(401, 'Assinatura do Access invalida.');
  return payload;
}

const JWKS_CACHE_TTL_MS = 60 * 60 * 1000;
const jwksCache = new Map();
const cryptoKeyCache = new Map();

async function getJwks(jwksUrl) {
  const cached = jwksCache.get(jwksUrl);
  const now = Date.now();

  if (cached && cached.expiresAt > now) {
    return cached.keys;
  }

  const response = await fetch(jwksUrl);
  if (!response.ok) throw httpError(502, 'Nao foi possivel validar chaves do Cloudflare Access.');
  const body = await response.json();
  const keys = body.keys || [];
  jwksCache.set(jwksUrl, { keys, expiresAt: now + JWKS_CACHE_TTL_MS });

  return keys;
}

async function getCryptoKey(jwk) {
  const cached = cryptoKeyCache.get(jwk.kid);
  if (cached) return cached;

  const key = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );
  cryptoKeyCache.set(jwk.kid, key);

  return key;
}

function isAudienceValid(value, expected) {
  return Array.isArray(value) ? value.includes(expected) : value === expected;
}

function getAllowedEmails(env) {
  const configured = String(env.ACCESS_ALLOWED_EMAILS || '').split(',').map((email) => email.trim().toLowerCase()).filter(Boolean);
  return configured.length ? configured : AUTHENTICATED_EMAILS;
}

function isAccessRequired(env) {
  return String(env.REQUIRE_CF_ACCESS ?? 'true').trim().toLowerCase() !== 'false';
}

function base64UrlDecodeToString(value) {
  const bytes = base64UrlToUint8Array(value);
  return new TextDecoder().decode(bytes);
}

function base64UrlToUint8Array(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function assertMetaSyncAuthorization(request, env) {
  const token = env.META_SYNC_TOKEN || env.SYNC_SECRET;
  if (!token) {
    throw httpError(500, 'META_SYNC_TOKEN nao configurado no Worker.');
  }

  if (request.headers.get('Authorization') !== `Bearer ${token}`) {
    throw httpError(401, 'Nao autorizado para sincronizar Meta Ads.');
  }
}

function assertSupabaseSyncAuthorization(request, env) {
  const token = env.SUPABASE_SYNC_TOKEN || env.INGEST_API_TOKEN || env.META_SYNC_TOKEN;
  if (!token) {
    throw httpError(500, 'SUPABASE_SYNC_TOKEN ou INGEST_API_TOKEN precisa estar configurado no Worker.');
  }

  if (request.headers.get('Authorization') !== `Bearer ${token}`) {
    throw httpError(401, 'Nao autorizado para sincronizar leads do Supabase.');
  }
}
async function assertRateLimit(request, limiter) {
  const key = request.headers.get('CF-Connecting-IP') || 'unknown';
  const { success } = await limiter.limit({ key });
  if (!success) {
    throw httpError(429, 'Muitas requisicoes. Tente novamente em instantes.');
  }
}

function assertIngestAuthorization(request, env) {
  if (!env.INGEST_API_TOKEN) {
    const error = new Error('INGEST_API_TOKEN nao configurado no Worker.');
    error.status = 500;
    throw error;
  }

  if (request.headers.get('Authorization') !== `Bearer ${env.INGEST_API_TOKEN}`) {
    const error = new Error('Nao autorizado.');
    error.status = 401;
    throw error;
  }
}

function getCorsOrigin(request, env) {
  const allowedOrigin = env.CORS_ORIGIN;
  const requestOrigin = request.headers.get('Origin');

  if (!allowedOrigin) return null;
  if (!requestOrigin) return allowedOrigin;
  return requestOrigin === allowedOrigin ? requestOrigin : null;
}

function json(body, status, origin) {
  return Response.json(body, { status, headers: corsHeaders(origin) });
}

function corsHeaders(origin) {
  const headers = {
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, CF-Access-Client-Id, CF-Access-Client-Secret',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    Vary: 'Origin',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  };

  if (origin) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}


