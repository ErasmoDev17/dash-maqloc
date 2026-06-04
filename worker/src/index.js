import { getDashboard, getRecentLeads, updateLeadStatus, upsertLead, upsertMetric } from './repository.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = env.CORS_ORIGIN || '*';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    try {
      if (request.method === 'GET' && url.pathname === '/api/health') {
        return json({ ok: true, service: 'dash-maqloc-worker', database: 'd1' }, 200, origin);
      }

      if (request.method === 'GET' && url.pathname === '/api/dashboard') {
        const filters = {
          period: url.searchParams.get('period') || '7d',
          platform: url.searchParams.get('platform') || 'all',
          startDate: url.searchParams.get('startDate'),
          endDate: url.searchParams.get('endDate')
        };
        return json(await getDashboard(env.DB, filters), 200, origin);
      }

      if (request.method === 'GET' && url.pathname === '/api/leads/recent') {
        return json(await getRecentLeads(env.DB), 200, origin);
      }

      if (request.method === 'PATCH' && /^\/api\/leads\/[^/]+\/status$/.test(url.pathname)) {
        assertIngestAuthorization(request, env);
        const id = decodeURIComponent(url.pathname.split('/')[3]);
        const body = await request.json();
        return json(await updateLeadStatus(env.DB, id, body.status), 200, origin);
      }

      if (request.method === 'GET' && url.pathname === '/api/chatwoot/conversations') {
        return json(await getChatwootConversations(env, url.searchParams.get('inboxId')), 200, origin);
      }

      if (request.method === 'POST' && url.pathname === '/api/ingest/n8n/lead') {
        assertIngestAuthorization(request, env);
        return json(await upsertLead(env.DB, await request.json()), 201, origin);
      }

      if (request.method === 'POST' && url.pathname === '/api/ingest/n8n/metric') {
        assertIngestAuthorization(request, env);
        return json(await upsertMetric(env.DB, await request.json()), 201, origin);
      }

      return json({ ok: false, message: 'Rota nao encontrada.' }, 404, origin);
    } catch (error) {
      return json({ ok: false, message: error.message || 'Erro interno.' }, error.status || 500, origin);
    }
  }
};

async function getChatwootConversations(env, inboxId) {
  if (!env.CHATWOOT_BASE_URL || !env.CHATWOOT_ACCOUNT_ID || !env.CHATWOOT_API_ACCESS_TOKEN) {
    return { configured: false, conversations: [], inboxes: [] };
  }

  const headers = { api_access_token: env.CHATWOOT_API_ACCESS_TOKEN };

  const base = `${env.CHATWOOT_BASE_URL}/api/v1/accounts/${env.CHATWOOT_ACCOUNT_ID}`;

  const [openRaw, resolvedRaw, inboxResult] = await Promise.all([
    fetchAllPages(buildChatwootConversationUrl(base, 'open', inboxId), headers, 12),
    fetchAllPages(buildChatwootConversationUrl(base, 'resolved', inboxId), headers, 12),
    fetch(`${base}/inboxes`, { headers }).then((r) => r.ok ? r.json() : { payload: [] })
  ]);

  if (openRaw === null) {
    const error = new Error('Chatwoot não respondeu à requisição de conversas.');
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
  })).filter(isCustomerConversation);

  return { configured: true, conversations, inboxes };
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
    const response = await fetch(`${url}&page=${page}`, { headers });
    if (!response.ok) return page === 1 ? null : all;
    const data = await response.json();
    const payload = data.data?.payload || data.payload || [];
    all.push(...payload);
    if (payload.length < 25) break;
  }
  return all;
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

function json(body, status, origin) {
  return Response.json(body, { status, headers: corsHeaders(origin) });
}

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    Vary: 'Origin'
  };
}
