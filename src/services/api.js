const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8787/api' : '/api');

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    },
    ...options
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || 'Erro ao consultar API');
  }

  return response.json();
}

export function getDashboard(params) {
  const search = new URLSearchParams(params).toString();
  return request(`/dashboard?${search}`);
}

export function getRecentLeads() {
  return request('/leads/recent');
}

export function getChatwootConversations(params = {}) {
  const search = new URLSearchParams(params).toString();
  return request(`/chatwoot/conversations${search ? `?${search}` : ''}`);
}

export function updateLeadStatus(id, status) {
  return request(`/leads/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  });
}
export function syncMetaAds(params = {}) {
  const search = new URLSearchParams(params).toString();
  return request(`/meta/sync${search ? `?${search}` : ''}`, { method: 'POST' });
}
