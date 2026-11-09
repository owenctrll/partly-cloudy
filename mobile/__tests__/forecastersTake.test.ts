import { getAuth } from '@react-native-firebase/auth';
import { fetchForecastersTake, toForecastersTake } from '../src/services/forecastersTake';
import type { SavedLocation } from '../src/types';

const stillwater = {
  id: 'stillwater',
  city: 'Stillwater',
  state: 'OK',
  latitude: 36.1156,
  longitude: -97.0584,
} as SavedLocation;

const backendTake = {
  headline: 'Warm weather continues before a cooldown later in the week',
  confidence: 'high',
  confidenceReason: 'Forecasters are sure about the temperature trend.',
  keyPoints: ['Monday: Warm, highs in the low to mid 70s.', '', 'Thursday: Cooler.'],
  whatCouldChange: '',
  office: 'Norman, OK',
  officeId: 'OUN',
  issuedAt: '2026-11-09T17:18:00+00:00',
  sourceProductId: 'abc',
};

const fetchMock = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  globalThis.fetch = fetchMock;
  (getAuth() as unknown as { currentUser: object | null }).currentUser = { uid: 'u1' };
});

describe('toForecastersTake', () => {
  test('keeps the card fields and drops empty key points', () => {
    expect(toForecastersTake(backendTake)).toEqual({
      headline: backendTake.headline,
      confidence: 'high',
      confidenceReason: backendTake.confidenceReason,
      keyPoints: ['Monday: Warm, highs in the low to mid 70s.', 'Thursday: Cooler.'],
      whatCouldChange: '',
      office: 'Norman, OK',
      issuedAt: backendTake.issuedAt,
    });
  });

  test.each([
    ['no headline', { headline: '' }],
    ['an unknown confidence', { confidence: 'very sure' }],
    ['no key points', { keyPoints: [] }],
    ['key points that are not a list', { keyPoints: 'Monday: warm' }],
    ['no office', { office: undefined }],
  ])('rejects a take with %s', (_, change) => {
    expect(() => toForecastersTake({ ...backendTake, ...change })).toThrow();
  });
});

describe('fetchForecastersTake', () => {
  test('asks for the location with the login token', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => backendTake });

    const take = await fetchForecastersTake(stillwater);

    expect(take.office).toBe('Norman, OK');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/ai/summary?lat=36.1156&lon=-97.0584'),
      { headers: { Authorization: expect.stringMatching(/^Bearer /) } },
    );
  });

  test('throws when the backend has no take (503)', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 503, json: async () => ({}) });

    await expect(fetchForecastersTake(stillwater)).rejects.toThrow('503');
  });
});
