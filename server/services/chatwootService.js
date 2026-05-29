export async function getRecentChatwootConversations({ inboxId } = {}) {
  const baseUrl = process.env.CHATWOOT_BASE_URL;
  const accountId = process.env.CHATWOOT_ACCOUNT_ID;
  const token = process.env.CHATWOOT_API_ACCESS_TOKEN;

  if (!baseUrl || !accountId || !token) {
    return { configured: false, conversations: [], inboxes: [] };
  }

  const headers = { api_access_token: token };

  const [conversationsRes, inboxesRes] = await Promise.all([
    fetch(
      `${baseUrl}/api/v1/accounts/${accountId}/conversations?status=open${inboxId ? `&inbox_id=${inboxId}` : ''}`,
      { headers }
    ),
    fetch(`${baseUrl}/api/v1/accounts/${accountId}/inboxes`, { headers })
  ]);

  if (!conversationsRes.ok) {
    throw new Error(`Chatwoot respondeu ${conversationsRes.status}`);
  }

  const [convData, inboxData] = await Promise.all([
    conversationsRes.json(),
    inboxesRes.ok ? inboxesRes.json() : Promise.resolve({ payload: [] })
  ]);

  const conversations = (convData.data?.payload || convData.payload || []).slice(0, 50).map((item) => ({
    id: item.id,
    status: item.status,
    unreadCount: item.unread_count,
    contactName: item.meta?.sender?.name,
    contactPhone: item.meta?.sender?.phone_number,
    assigneeName: item.meta?.assignee?.name || null,
    labels: Array.isArray(item.labels) ? item.labels : [],
    url: `${baseUrl}/app/accounts/${accountId}/conversations/${item.id}`,
    lastActivityAt: item.last_activity_at
  }));

  const inboxes = (inboxData.payload || []).map((inbox) => ({
    id: inbox.id,
    name: inbox.name,
    channelType: inbox.channel_type
  }));

  return { configured: true, conversations, inboxes };
}
