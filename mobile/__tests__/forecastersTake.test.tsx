import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { getAuth } from '@react-native-firebase/auth';
import { ForecastersTakeCard, isStaleTake, WARNING_NOTE } from '../src/components/ForecastersTakeCard';
import { fetchForecastersTake, toForecastersTake } from '../src/services/forecastersTake';
import { ThemeProvider } from '../src/theme/ThemeContext';
import type { ForecastersTake, SavedLocation } from '../src/types';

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
  issuedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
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
      expect.objectContaining({ headers: { Authorization: expect.stringMatching(/^Bearer /) } }),
    );
  });

  test('throws for a take over a day old, so the card stays hidden', async () => {
    const old = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ ...backendTake, issuedAt: old }) });

    await expect(fetchForecastersTake(stillwater)).rejects.toThrow('over a day old');
  });

  test('throws when the backend has no take (503)', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 503, json: async () => ({}) });

    await expect(fetchForecastersTake(stillwater)).rejects.toThrow('503');
  });
});

describe('ForecastersTakeCard', () => {
  const take: ForecastersTake = {
    headline: 'Blizzard Warning for Thompson Pass Monday into Tuesday',
    confidence: 'medium',
    confidenceReason: 'Computer models agree on the storm.',
    keyPoints: ['Monday: Heavy snow and wind at Thompson Pass.', 'Tuesday: Snow turns to rain.'],
    whatCouldChange: '',
    office: 'Anchorage, AK',
    issuedAt: new Date().toISOString(),
  };

  async function render(card: ForecastersTake, warningActive = false) {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <ThemeProvider><ForecastersTakeCard take={card} warningActive={warningActive} /></ThemeProvider>,
      );
    });
    return renderer;
  }
  const textOf = (renderer: ReactTestRenderer.ReactTestRenderer) =>
    renderer.root.findAllByType(Text).map(node => React.Children.toArray(node.props.children).join(''));
  const open = (renderer: ReactTestRenderer.ReactTestRenderer) =>
    ReactTestRenderer.act(async () => renderer.root.findAll(node =>
      node.props.accessibilityRole === 'button' && typeof node.props.onPress === 'function')[0].props.onPress());

  test('folded, it shows the headline and confidence only', async () => {
    const shown = textOf(await render(take));
    expect(shown).toContain(take.headline);
    expect(shown).toContain('Medium confidence');
    expect(shown).not.toContain(take.keyPoints[0]);
    expect(shown.some(t => t.startsWith('Older summary'))).toBe(false);
    expect(shown).not.toContain(WARNING_NOTE);
  });

  test('during a warning, the folded card points to the alert, for screen readers too', async () => {
    const renderer = await render(take, true);
    expect(textOf(renderer)).toContain(WARNING_NOTE);
    const button = renderer.root.findAll(node => node.props.accessibilityRole === 'button')[0];
    expect(button.props.accessibilityLabel).toContain(WARNING_NOTE);
  });

  test('opened, it shows the points and source, and skips an empty "What could change"', async () => {
    const renderer = await render(take);
    await open(renderer);
    const shown = textOf(renderer);
    expect(shown).toContain(take.keyPoints[1]);
    expect(shown).not.toContain('What could change');
    expect(shown.some(t => t.startsWith('From the NWS Anchorage, AK forecast discussion'))).toBe(true);
  });

  test('a take from more than 12 hours ago says how old it is', async () => {
    const old = new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString();
    const shown = textOf(await render({ ...take, issuedAt: old }));
    expect(shown.some(t => t.startsWith('Older summary · issued'))).toBe(true);
  });

  test('isStaleTake uses a 12-hour limit', () => {
    const now = new Date('2026-11-09T18:00:00Z');
    expect(isStaleTake('2026-11-09T06:30:00Z', now)).toBe(false);
    expect(isStaleTake('2026-11-09T05:30:00Z', now)).toBe(true);
  });
});

