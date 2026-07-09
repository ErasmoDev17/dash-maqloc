import { afterEach, describe, expect, it, vi } from 'vitest';
import { syncChatwootRevenue } from './chatwootRevenue.js';

function makeEnv(overrides = {}) {
  return {
    CHATWOOT_BASE_URL: 'https://chat.example.com',
    CHATWOOT_ACCOUNT_ID: '1',
    CHATWOOT_API_ACCESS_TOKEN: 'token',
    DB: makeDb(),
    ...overrides
  };
}

function makeDb(changesByPhone = {}) {
  const calls = [];
  return {
    calls,
    prepare: (sql) => ({
      bind: (valor, telefone) => {
        calls.push({ sql, valor, telefone });
        return {
          run: async () => ({ meta: { changes: changesByPhone[telefone] ?? 0 } })
        };
      }
    })
  };
}

function conversationsResponse(payload) {
  return { ok: true, json: async () => ({ data: { payload } }) };
}

describe('syncChatwootRevenue', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('nao chama a API quando o Chatwoot nao esta configurado', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const result = await syncChatwootRevenue(makeEnv({ CHATWOOT_BASE_URL: undefined }));

    expect(result).toEqual({ fetched: 0, matched: 0, unmatched: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('grava o valor_venda no lead cujo telefone bate com o contato da conversa', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(conversationsResponse([
        { custom_attributes: { valor_da_venda: 350 }, meta: { sender: { phone_number: '+55 11 98888-7777' } } }
      ]))
      .mockResolvedValue(conversationsResponse([]));
    vi.stubGlobal('fetch', fetchMock);

    const db = makeDb({ '5511988887777': 1 });
    const result = await syncChatwootRevenue(makeEnv({ DB: db }));

    expect(result).toEqual({ fetched: 1, matched: 1, unmatched: 0 });
    expect(db.calls[0]).toMatchObject({ valor: 350, telefone: '5511988887777' });
  });

  it('conta como unmatched quando nenhum lead tem aquele telefone', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(conversationsResponse([
        { custom_attributes: { valor_da_venda: 100 }, meta: { sender: { phone_number: '11999999999' } } }
      ]))
      .mockResolvedValue(conversationsResponse([]));
    vi.stubGlobal('fetch', fetchMock);

    const result = await syncChatwootRevenue(makeEnv({ DB: makeDb() }));

    expect(result.matched).toBe(0);
    expect(result.unmatched).toBe(1);
  });

  it('ignora conversas sem valor_da_venda preenchido', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(conversationsResponse([
        { custom_attributes: {}, meta: { sender: { phone_number: '11999999999' } } }
      ]))
      .mockResolvedValue(conversationsResponse([]));
    vi.stubGlobal('fetch', fetchMock);

    const db = makeDb();
    const result = await syncChatwootRevenue(makeEnv({ DB: db }));

    expect(result.matched).toBe(0);
    expect(result.unmatched).toBe(0);
    expect(db.calls).toHaveLength(0);
  });

  it('conta como unmatched quando a conversa nao tem telefone de contato', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(conversationsResponse([
        { custom_attributes: { valor_da_venda: 50 }, meta: { sender: {} } }
      ]))
      .mockResolvedValue(conversationsResponse([]));
    vi.stubGlobal('fetch', fetchMock);

    const result = await syncChatwootRevenue(makeEnv({ DB: makeDb() }));

    expect(result.matched).toBe(0);
    expect(result.unmatched).toBe(1);
  });
});
