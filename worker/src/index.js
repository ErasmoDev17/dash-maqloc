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
  const query = new URLSearchParams({ status: 'open' });
  if (inboxId) query.set('inbox_id', inboxId);

  const [conversationsResponse, inboxesResponse] = await Promise.all([
    fetch(`${env.CHATWOOT_BASE_URL}/api/v1/accounts/${env.CHATWOOT_ACCOUNT_ID}/conversations?${query}`, { headers }),
    fetch(`${env.CHATWOOT_BASE_URL}/api/v1/accounts/${env.CHATWOOT_ACCOUNT_ID}/inboxes`, { headers })
  ]);

  if (!conversationsResponse.ok || !inboxesResponse.ok) {
    const error = new Error(`Chatwoot respondeu ${conversationsResponse.status}/${inboxesResponse.status}.`);
    error.status = 502;
    throw error;
  }

  const [result, inboxResult] = await Promise.all([conversationsResponse.json(), inboxesResponse.json()]);
  const rawInboxes = Array.isArray(inboxResult) ? inboxResult : (inboxResult.payload || inboxResult.data?.payload || []);
  const inboxes = rawInboxes.map((inbox) => ({
    id: inbox.id,
    name: inbox.name,
    channelType: inbox.channel_type
  }));
  const conversations = (result.data?.payload || result.payload || []).slice(0, 20).map((conversation) => ({
    id: conversation.id,
    inboxId: conversation.inbox_id,
    inboxName: inboxes.find((inbox) => inbox.id === conversation.inbox_id)?.name || '',
    status: conversation.status,
    unreadCount: conversation.unread_count,
    contactName: conversation.meta?.sender?.name,
    contactPhone: conversation.meta?.sender?.phone_number,
    url: `${env.CHATWOOT_BASE_URL}/app/accounts/${env.CHATWOOT_ACCOUNT_ID}/conversations/${conversation.id}`,
    lastActivityAt: conversation.last_activity_at
  }));

  return { configured: true, conversations, inboxes };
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
