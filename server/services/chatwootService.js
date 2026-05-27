export async function getRecentChatwootConversations() {
  const baseUrl = process.env.CHATWOOT_BASE_URL;
  const accountId = process.env.CHATWOOT_ACCOUNT_ID;
  const token = process.env.CHATWOOT_API_ACCESS_TOKEN;

  if (!baseUrl || !accountId || !token) {
    return { configured: false, conversations: [] };
  }

  const response = await fetch(`${baseUrl}/api/v1/accounts/${accountId}/conversations?status=open`, {
    headers: { api_access_token: token }
  });

  if (!response.ok) {
    throw new Error(`Chatwoot respondeu ${response.status}`);
  }

  const data = await response.json();
  const conversations = (data.data?.payload || data.payload || []).slice(0, 20).map((item) => ({
    id: item.id,
    status: item.status,
    unreadCount: item.unread_count,
    contactName: item.meta?.sender?.name,
    contactPhone: item.meta?.sender?.phone_number,
    url: `${baseUrl}/app/accounts/${accountId}/conversations/${item.id}`,
    lastActivityAt: item.last_activity_at
  }));

  return { configured: true, conversations };
}
