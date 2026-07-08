import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchWithRetry } from './fetchWithRetry.js';

function makeResponse(status, headers = {}) {
  return { ok: status >= 200 && status < 300, status, headers: new Map(Object.entries(headers)) };
}

describe('fetchWithRetry', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('retorna imediatamente em caso de sucesso, sem tentar de novo', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200));
    vi.stubGlobal('fetch', fetchMock);

    const response = await fetchWithRetry('https://example.com');

    expect(response.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('nao tenta de novo em status nao-retryable (ex.: 404)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(404));
    vi.stubGlobal('fetch', fetchMock);

    const response = await fetchWithRetry('https://example.com');

    expect(response.status).toBe(404);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('tenta de novo em 429 e eventualmente retorna sucesso', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(makeResponse(429))
      .mockResolvedValueOnce(makeResponse(200));
    vi.stubGlobal('fetch', fetchMock);

    const promise = fetchWithRetry('https://example.com', {}, { baseDelayMs: 10 });
    await vi.runAllTimersAsync();
    const response = await promise;

    expect(response.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('desiste apos esgotar as tentativas e retorna a ultima resposta', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(503));
    vi.stubGlobal('fetch', fetchMock);

    const promise = fetchWithRetry('https://example.com', {}, { retries: 2, baseDelayMs: 10 });
    await vi.runAllTimersAsync();
    const response = await promise;

    expect(response.status).toBe(503);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('tenta de novo apos erro de rede e eventualmente sobe o erro se nunca funcionar', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('network down'));
    vi.stubGlobal('fetch', fetchMock);

    const promise = fetchWithRetry('https://example.com', {}, { retries: 1, baseDelayMs: 10 });
    const assertion = expect(promise).rejects.toThrow('network down');
    await vi.runAllTimersAsync();
    await assertion;
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('respeita o header Retry-After em vez do backoff exponencial', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(makeResponse(429, { 'Retry-After': '5' }))
      .mockResolvedValueOnce(makeResponse(200));
    vi.stubGlobal('fetch', fetchMock);

    const promise = fetchWithRetry('https://example.com', {}, { baseDelayMs: 10 });

    await vi.advanceTimersByTimeAsync(4999);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    const response = await promise;
    expect(response.ok).toBe(true);
  });
});
