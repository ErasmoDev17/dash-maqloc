import { syncSupabaseLeads } from './supabaseLeads.js';
import { sendSyncFailureAlert } from './alerts.js';
import { dateOnlyDaysAgo, todayDateOnly } from '../../shared/date.js';
import { fetchWithRetry } from './fetchWithRetry.js';

const RECONCILE_TABLES = ['lead_meta_ads', 'lead_google_ads', 'lead_organico'];
const RESYNC_WINDOW_DAYS = 90;

export async function reconcileSupabaseD1(env) {
  const divergences = [];

  for (const table of RECONCILE_TABLES) {
    const supabaseCount = await countSupabaseRows(env, table);
    const d1Count = await countD1Rows(env.DB, table);
    if (supabaseCount > d1Count) {
      divergences.push({ table, supabaseCount, d1Count, missing: supabaseCount - d1Count });
    }
  }

  if (divergences.length === 0) {
    return { ok: true, divergences: [] };
  }

  const resyncResult = await syncSupabaseLeads(env, {
    startDate: dateOnlyDaysAgo(RESYNC_WINDOW_DAYS),
    endDate: todayDateOnly()
  });

  const message = [
    ...divergences.map((d) => `${d.table}: ${d.missing} lead(s) faltando no D1 (Supabase=${d.supabaseCount}, D1=${d.d1Count})`),
    '',
    `Re-sync automatico (ultimos ${RESYNC_WINDOW_DAYS} dias): ${resyncResult.synced} salvos, ${resyncResult.skipped} pulados.`
  ].join('\n');

  await sendSyncFailureAlert(env, { source: 'reconciliation', message });

  return { ok: true, divergences, resyncResult };
}

async function countSupabaseRows(env, tableName) {
  const url = `${String(env.SUPABASE_URL).replace(/\/$/, '')}/rest/v1/${tableName}?select=id&limit=1`;
  const response = await fetchWithRetry(url, {
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      Prefer: 'count=exact'
    }
  });

  if (!response.ok) {
    throw new Error(`Erro ao contar ${tableName} no Supabase: ${response.status}`);
  }

  const contentRange = response.headers.get('content-range') || '';
  const total = Number(contentRange.split('/')[1]);
  return Number.isFinite(total) ? total : 0;
}

async function countD1Rows(db, tableName) {
  const { results } = await db
    .prepare("SELECT COUNT(*) AS total FROM leads WHERE json_extract(raw_payload, '$.raw_table') = ?")
    .bind(tableName)
    .all();

  return Number(results[0]?.total || 0);
}
