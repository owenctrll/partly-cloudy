// React Native's fetch on Android never gives up by default, so a weak signal
// or a server that accepts the connection but never answers would leave a
// screen on "Loading…" for good. Every request goes through here instead, so
// it fails after a while and the screen can say so and offer a retry.

// Long enough for a Cloud Run cold start plus the backend's own NWS calls.
export const DEFAULT_TIMEOUT_MS = 20_000;

export class RequestTimeoutError extends Error {
  constructor(url: string, timeoutMs: number) {
    super(`No response after ${Math.round(timeoutMs / 1000)} s: ${url}`);
    this.name = 'RequestTimeoutError';
  }
}

/** fetch, but it rejects with RequestTimeoutError if no response arrives in time. */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (e) {
    if (controller.signal.aborted) throw new RequestTimeoutError(url, timeoutMs);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
