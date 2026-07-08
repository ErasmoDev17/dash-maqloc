import { dateOnlyDaysAgo, todayDateOnly } from '../../shared/date.js';
import { fetchWithRetry } from './fetchWithRetry.js';

const DEFAULT_META_API_VERSION = 'v23.0';
const DEFAULT_PAGE_LIMIT = 500;
const MAX_PAGES = 25;
const MAX_SYNC_DAYS = 31;

const INSIGHT_FIELDS = [
  'date_start',
  'campaign_id',
  'campaign_name',
  'adset_id',
  'adset_name',
  'ad_id',
  'ad_name',
  'impressions',
  'reach',
  'frequency',
  'clicks',
  'inline_link_clicks',
  'spend',
  'cpc',
  'cpm',
  'ctr',
  'inline_link_click_ctr',
  'actions',
  'cost_per_action_type',
  'action_values',
  'purchase_roas',
  'website_purchase_roas'
];

const CONVERSATION_ACTION_TYPES = [
  'lead',
  'onsite_conversion.lead_grouped',
  'onsite_conversion.messaging_conversation_started_7d',
  'onsite_conversion.messaging_first_reply',
  'messaging_conversation_started_7d'
];

const REVENUE_ACTION_TYPES = [
  'purchase',
  'offsite_conversion.fb_pixel_purchase',
  'omni_purchase'
];

export async function fetchMetaAdMetrics(env, options = {}) {
  const config = getMetaConfig(env);
  const range = getMetaDateRange(options);
  const rows = await fetchMetaInsights(config, range, options);

  return rows
    .map((row) => normalizeMetaInsight(row))
    .filter((metric) => metric.campaign_id && metric.date);
}

export function normalizeMetaInsight(row) {
  const impressions = toNumber(row.impressions);
  const reach = toNumber(row.reach);
  const clicks = toNumber(row.inline_link_clicks || row.clicks);
  const spend = toNumber(row.spend);
  const conversions = getActionValue(row.actions, CONVERSATION_ACTION_TYPES);
  const revenue = getActionValue(row.action_values, REVENUE_ACTION_TYPES);

  return {
    platform: 'meta',
    campaign_id: row.campaign_id || '',
    campaign_name: row.campaign_name || null,
    adset_id: row.adset_id || '',
    adset_name: row.adset_name || null,
    ad_id: row.ad_id || '',
    ad_name: row.ad_name || null,
    impressions,
    reach,
    frequency: toNumber(row.frequency),
    clicks,
    spend,
    cpc: toNumber(row.cpc || (clicks ? spend / clicks : 0)),
    cpm: toNumber(row.cpm || (impressions ? (spend / impressions) * 1000 : 0)),
    ctr: toNumber(row.inline_link_click_ctr || row.ctr || (impressions ? (clicks / impressions) * 100 : 0)),
    conversions,
    cost_per_result: getCostPerActionValue(row.cost_per_action_type, CONVERSATION_ACTION_TYPES) || (conversions ? spend / conversions : 0),
    result_type: conversions ? 'Conversas/Leads Meta' : null,
    revenue,
    roas: getRoasValue(row, spend, revenue),
    date: String(row.date_start || '').slice(0, 10),
    raw_meta: row
  };
}

export function getMetaDateRange({ startDate, endDate } = {}) {
  const since = normalizeDateOnly(startDate) || dateOnlyDaysAgo(1);
  const until = normalizeDateOnly(endDate) || todayDateOnly();

  if (since > until) {
    throw httpError(400, 'startDate nao pode ser maior que endDate.');
  }

  const rangeDays = getRangeDays(since, until);
  if (rangeDays > MAX_SYNC_DAYS) {
    throw httpError(400, `Periodo maximo para sincronizacao Meta Ads e de ${MAX_SYNC_DAYS} dias. Rode o backfill mes a mes.`);
  }

  return { since, until, days: rangeDays };
}

async function fetchMetaInsights(config, range, options = {}) {
  const rows = [];
  let nextUrl = buildInsightsUrl(config, range, options);

  for (let page = 1; nextUrl && page <= MAX_PAGES; page += 1) {
    const data = await fetchMetaJson(nextUrl);
    const pageRows = Array.isArray(data.data) ? data.data : [];
    rows.push(...pageRows);
    nextUrl = data.paging?.next || null;

    if (!pageRows.length) break;
  }

  return rows;
}

function buildInsightsUrl(config, range, options = {}) {
  const url = new URL(`https://graph.facebook.com/${config.apiVersion}/${config.adAccountId}/insights`);
  url.searchParams.set('level', 'ad');
  url.searchParams.set('fields', INSIGHT_FIELDS.join(','));
  url.searchParams.set('time_increment', '1');
  url.searchParams.set('limit', String(options.limit || DEFAULT_PAGE_LIMIT));
  url.searchParams.set('time_range', JSON.stringify({ since: range.since, until: range.until }));
  url.searchParams.set('access_token', config.accessToken);
  return url.toString();
}

async function fetchMetaJson(url) {
  const response = await fetchWithRetry(url);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = data.error?.message || data.error?.error_user_msg || 'Erro ao consultar Meta Marketing API.';
    throw httpError(response.status, message);
  }

  return data;
}

function getRoasValue(row, spend, revenue) {
  const directRoas = firstActionStatsValue(row.purchase_roas) || firstActionStatsValue(row.website_purchase_roas);
  if (directRoas) return directRoas;
  return spend ? revenue / spend : 0;
}

function firstActionStatsValue(value) {
  if (!Array.isArray(value)) return 0;
  return value.reduce((max, item) => Math.max(max, toNumber(item.value)), 0);
}
function getMetaConfig(env) {
  if (!env.META_ACCESS_TOKEN) {
    throw httpError(500, 'META_ACCESS_TOKEN nao configurado no Worker.');
  }
  if (!env.META_AD_ACCOUNT_ID) {
    throw httpError(500, 'META_AD_ACCOUNT_ID nao configurado no Worker.');
  }

  return {
    apiVersion: env.META_API_VERSION || DEFAULT_META_API_VERSION,
    adAccountId: normalizeAdAccountId(env.META_AD_ACCOUNT_ID),
    accessToken: env.META_ACCESS_TOKEN
  };
}

function normalizeAdAccountId(value) {
  const text = String(value || '').trim();
  return text.startsWith('act_') ? text : `act_${text}`;
}

function getCostPerActionValue(actions, actionTypes) {
  if (!Array.isArray(actions)) return 0;
  const match = actions.find((action) => actionTypes.includes(action.action_type));
  return toNumber(match?.value);
}
function getActionValue(actions, actionTypes) {
  if (!Array.isArray(actions)) return 0;
  return actions
    .filter((action) => actionTypes.includes(action.action_type))
    .reduce((total, action) => total + toNumber(action.value), 0);
}

function getRangeDays(since, until) {
  const startTime = Date.parse(`${since}T00:00:00.000Z`);
  const endTime = Date.parse(`${until}T00:00:00.000Z`);
  return Math.floor((endTime - startTime) / 86400000) + 1;
}

function normalizeDateOnly(value) {
  if (!value) return null;
  const text = String(value).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
}

function toNumber(value) {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value === 'number') return value;
  return Number(String(value).replace(',', '.')) || 0;
}

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}
