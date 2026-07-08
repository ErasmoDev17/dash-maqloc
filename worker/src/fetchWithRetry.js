const DEFAULT_RETRY_STATUSES = [429, 500, 502, 503, 504];

export async function fetchWithRetry(url, options = {}, config = {}) {
  const { retries = 3, baseDelayMs = 500, retryStatuses = DEFAULT_RETRY_STATUSES } = config;

  for (let attempt = 0; ; attempt += 1) {
    let response;
    try {
      response = await fetch(url, options);
    } catch (error) {
      if (attempt >= retries) throw error;
      await sleep(getBackoffMs(attempt, baseDelayMs, null));
      continue;
    }

    if (response.ok || !retryStatuses.includes(response.status) || attempt >= retries) {
      return response;
    }

    await sleep(getBackoffMs(attempt, baseDelayMs, response));
  }
}

function getBackoffMs(attempt, baseDelayMs, response) {
  const retryAfterHeader = response?.headers?.get?.('Retry-After');
  if (retryAfterHeader) {
    const seconds = Number(retryAfterHeader);
    if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  }
  return baseDelayMs * 2 ** attempt;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
