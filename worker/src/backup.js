const CLOUDFLARE_API_BASE = 'https://api.cloudflare.com/client/v4';

export async function backupD1(env) {
  if (!env.CLOUDFLARE_API_TOKEN || !env.CLOUDFLARE_ACCOUNT_ID || !env.D1_DATABASE_ID) {
    throw httpError(500, 'CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID e D1_DATABASE_ID precisam estar configurados no Worker.');
  }
  if (!env.BACKUP_BUCKET) {
    throw httpError(500, 'Binding R2 BACKUP_BUCKET nao configurado no Worker.');
  }

  const signedUrl = await requestExport(env);
  const dump = await fetch(signedUrl);
  if (!dump.ok) {
    throw httpError(502, `Falha ao baixar export do D1 (status ${dump.status}).`);
  }

  const key = `d1-backups/dash-maqloc-db-${new Date().toISOString().slice(0, 10)}.sql`;
  await env.BACKUP_BUCKET.put(key, dump.body);

  return { key };
}

async function requestExport(env, currentBookmark) {
  const response = await fetch(
    `${CLOUDFLARE_API_BASE}/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/d1/database/${env.D1_DATABASE_ID}/export`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        output_format: 'polling',
        dump_options: {},
        current_bookmark: currentBookmark
      })
    }
  );

  const body = await response.json();
  if (!response.ok || !body.success) {
    throw httpError(502, `Erro ao exportar D1: ${JSON.stringify(body.errors || body)}`);
  }

  const result = body.result;
  if (result.status === 'complete') {
    return result.result.signed_url;
  }
  if (result.status === 'error') {
    throw httpError(502, `Export do D1 falhou: ${result.error || JSON.stringify(result.messages)}`);
  }

  await new Promise((resolve) => setTimeout(resolve, 1500));
  return requestExport(env, result.at_bookmark);
}

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}
