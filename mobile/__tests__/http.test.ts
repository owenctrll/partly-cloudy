import { fetchWithTimeout, RequestTimeoutError } from '../src/services/http';

const fetchMock = jest.fn();

beforeEach(() => {
  jest.useFakeTimers();
  fetchMock.mockReset();
  globalThis.fetch = fetchMock;
});

afterEach(() => {
  jest.useRealTimers();
});

// A request that never answers, like a hung server, until it's aborted.
function hangUntilAborted(_url: string, init: RequestInit) {
  return new Promise((_resolve, reject) => {
    init.signal?.addEventListener('abort', () => reject(new Error('Aborted')));
  });
}

describe('fetchWithTimeout', () => {
  test('passes the response through when it arrives in time', async () => {
    const response = { ok: true, status: 200 };
    fetchMock.mockResolvedValue(response);

    await expect(fetchWithTimeout('https://example.test/a', { method: 'POST' })).resolves.toBe(response);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://example.test/a',
      expect.objectContaining({ method: 'POST', signal: expect.anything() }),
    );
  });

  test('gives up on a request that never answers', async () => {
    fetchMock.mockImplementation(hangUntilAborted);

    const result = fetchWithTimeout('https://example.test/slow', {}, 5000);
    jest.advanceTimersByTime(5000);

    await expect(result).rejects.toBeInstanceOf(RequestTimeoutError);
  });

  test('keeps other network errors as they are', async () => {
    const offline = new TypeError('Network request failed');
    fetchMock.mockRejectedValue(offline);

    await expect(fetchWithTimeout('https://example.test/a')).rejects.toBe(offline);
  });
});
