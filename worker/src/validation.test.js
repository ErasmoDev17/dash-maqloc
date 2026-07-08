import { describe, expect, it } from 'vitest';
import { leadIngestSchema, metricIngestSchema, readValidatedJson } from './validation.js';

function makeRequest(body) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return new Request('https://example.com', { method: 'POST', body: text });
}

describe('readValidatedJson', () => {
  it('aceita um payload valido e permite campos extras (passthrough)', async () => {
    const request = makeRequest({ telefone: '119', nome: 'Fulano', campo_desconhecido: 'ok' });
    const result = await readValidatedJson(request, leadIngestSchema);
    expect(result.telefone).toBe('119');
    expect(result.campo_desconhecido).toBe('ok');
  });

  it('rejeita JSON invalido com 400', async () => {
    const request = makeRequest('isso nao e json {{{');
    await expect(readValidatedJson(request, leadIngestSchema)).rejects.toMatchObject({ status: 400 });
  });

  it('rejeita um payload que nao e objeto (ex.: array)', async () => {
    const request = makeRequest([1, 2, 3]);
    await expect(readValidatedJson(request, leadIngestSchema)).rejects.toMatchObject({ status: 400 });
  });

  it('rejeita campos com tipo claramente errado (ex.: telefone como objeto)', async () => {
    const request = makeRequest({ telefone: { nested: true } });
    await expect(readValidatedJson(request, leadIngestSchema)).rejects.toMatchObject({ status: 400 });
  });

  it('rejeita corpo maior que o limite configurado', async () => {
    const request = makeRequest({ telefone: '119', nome: 'a'.repeat(200) });
    await expect(readValidatedJson(request, leadIngestSchema, 50)).rejects.toMatchObject({ status: 413 });
  });

  it('valida o schema de metrica separadamente', async () => {
    const request = makeRequest({ platform: 'meta', campaign_id: 'abc', date: '2026-07-08' });
    const result = await readValidatedJson(request, metricIngestSchema);
    expect(result.platform).toBe('meta');
  });
});
