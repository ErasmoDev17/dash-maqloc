const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8787/api' : '/api');

/**
 * @typedef {object} RequestOptions
 * @property {AbortSignal} [signal]
 * @property {string} [method]
 * @property {BodyInit} [body]
 * @property {Record<string, string>} [headers]
 */

/**
 * @param {string} path
 * @param {RequestOptions} [options]
 * @returns {Promise<any>}
 */
async function request(path, options = {}) {
  const { signal, ...rest } = options;
  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...rest.headers
    },
    signal,
    ...rest
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(formatApiError(message, response.status));
  }

  return response.json();
}

/**
 * @param {Record<string, string>} params - period, platform e (se period='custom') startDate/endDate.
 * @param {AbortSignal} [signal]
 */
export function getDashboard(params, signal) {
  const search = new URLSearchParams(params).toString();
  return request(`/dashboard?${search}`, { signal });
}

export function getRecentLeads() {
  return request('/leads/recent');
}

/**
 * @param {Record<string, string>} [params] - period, inboxId e (se period='custom') startDate/endDate.
 * @param {AbortSignal} [signal]
 */
export function getChatwootConversations(params = {}, signal) {
  const search = new URLSearchParams(params).toString();
  return request(`/chatwoot/conversations${search ? `?${search}` : ''}`, { signal });
}

/**
 * @param {string} id
 * @param {'novo'|'atendido'|'qualificado'|'agendado'|'convertido'|'perdido'} status
 */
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

export function syncSupabaseLeads(params = {}) {
  const search = new URLSearchParams(params).toString();
  return request(`/supabase/leads/sync${search ? `?${search}` : ''}`, { method: 'POST' });
}

export function syncChatwootRevenue() {
  return request('/chatwoot/revenue/sync', { method: 'POST' });
}

function formatApiError(message, status) {
  const text = String(message || '').trim();

  try {
    const parsed = JSON.parse(text);
    if (parsed.message) return parsed.message;
    if (parsed.error) return parsed.error;
  } catch (_) {
    // Ignora: alguns erros da Cloudflare chegam como HTML.
  }

  if (text.includes('Worker exceeded resource limits') || text.includes('1102')) {
    return 'A sincronizacao ficou pesada para o Worker. Tente um periodo menor ou sincronize por partes.';
  }

  if (text.startsWith('<!DOCTYPE html') || text.startsWith('<html')) {
    return `Erro ${status} na Cloudflare. A resposta veio em HTML; verifique os logs do Worker.`;
  }

  return text || 'Erro ao consultar API';
}
