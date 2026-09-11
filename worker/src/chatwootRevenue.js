import { fetchWithRetry } from './fetchWithRetry.js';
import { normalizePhoneBR } from './constants.js';

const REVENUE_ATTRIBUTE_KEY = 'valor_da_venda';

export async function syncChatwootRevenue(env) {
  if (!env.CHATWOOT_BASE_URL || !env.CHATWOOT_ACCOUNT_ID || !env.CHATWOOT_API_ACCESS_TOKEN) {
    return { fetched: 0, matched: 0, unmatched: 0 };
  }

  const headers = { api_access_token: env.CHATWOOT_API_ACCESS_TOKEN };
  const base = `${env.CHATWOOT_BASE_URL}/api/v1/accounts/${env.CHATWOOT_ACCOUNT_ID}`;

  const [openConversations, pendingConversations, resolvedConversations] = await Promise.all([
    fetchAllConversations(`${base}/conversations?status=open`, headers),
    fetchAllConversations(`${base}/conversations?status=pending`, headers),
    fetchAllConversations(`${base}/conversations?status=resolved`, headers)
  ]);

  const conversations = [...openConversations, ...pendingConversations, ...resolvedConversations];
  let matched = 0;
  let unmatched = 0;

  for (const conversation of conversations) {
    const valor = Number(conversation.custom_attributes?.[REVENUE_ATTRIBUTE_KEY]);
    if (!valor || valor <= 0) continue;

    const telefone = normalizePhoneBR(conversation.meta?.sender?.phone_number || '');
    if (!telefone) {
      unmatched += 1;
      continue;
    }

    const result = await env.DB.prepare('UPDATE leads SET valor_venda = ? WHERE telefone = ?')
      .bind(valor, telefone)
      .run();

    if (result.meta.changes > 0) matched += 1;
    else unmatched += 1;
  }

  return { fetched: conversations.length, matched, unmatched };
}

async function fetchAllConversations(url, headers, maxPages = 12) {
  const all = [];
  for (let page = 1; page <= maxPages; page++) {
    const separator = url.includes('?') ? '&' : '?';
    const response = await fetchWithRetry(`${url}${separator}page=${page}`, { headers });
    if (!response.ok) return all;
    const data = await response.json();
    const payload = data.data?.payload || data.payload || [];
    all.push(...payload);
    if (payload.length < 25) break;
  }
  return all;
}
