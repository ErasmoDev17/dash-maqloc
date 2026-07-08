import { describe, expect, it } from 'vitest';
import { handleHealthCheck } from './index.js';

function makeEnv(overrides = {}) {
  return {
    CHATWOOT_API_ACCESS_TOKEN: 'x',
    INGEST_API_TOKEN: 'x',
    META_ACCESS_TOKEN: 'x',
    META_SYNC_TOKEN: 'x',
    SUPABASE_SERVICE_ROLE_KEY: 'x',
    SUPABASE_SYNC_TOKEN: 'x',
    CLOUDFLARE_API_TOKEN: 'x',
    RESEND_API_KEY: 'x',
    DB: { prepare: () => ({ first: async () => ({ '1': 1 }) }) },
    ...overrides
  };
}

describe('handleHealthCheck', () => {
  it('retorna 200 e ok:true quando o D1 responde e todos os secrets estao presentes', async () => {
    const response = await handleHealthCheck(makeEnv(), null);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.database).toBe('d1');
    expect(body.missingSecrets).toBeUndefined();
  });

  it('retorna 503 e lista os secrets faltando (fail-fast) mesmo com o banco ok', async () => {
    const env = makeEnv({ META_ACCESS_TOKEN: '', RESEND_API_KEY: undefined });
    const response = await handleHealthCheck(env, null);
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.ok).toBe(false);
    expect(body.missingSecrets).toEqual(expect.arrayContaining(['META_ACCESS_TOKEN', 'RESEND_API_KEY']));
  });

  it('retorna 503 quando a consulta ao D1 falha (health check profundo)', async () => {
    const env = makeEnv({
      DB: { prepare: () => ({ first: async () => { throw new Error('D1 indisponivel'); } }) }
    });
    const response = await handleHealthCheck(env, null);
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.ok).toBe(false);
    expect(body.database).toBe('error');
    expect(body.databaseError).toBe('D1 indisponivel');
  });
});
