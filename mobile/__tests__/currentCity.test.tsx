import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { getAuth } from '@react-native-firebase/auth';
import { CurrentLocationCard } from '../src/components/CurrentLocationCard';
import { cityKey, findCity, isCitySaved } from '../src/locations/currentCity';
import type { CurrentLocationState } from '../src/locations/useCurrentLocation';
import { ThemeProvider } from '../src/theme/ThemeContext';
import type { LocationWeather, SavedLocation } from '../src/types';

const stillwater = {
  id: 'current',
  city: 'Stillwater',
  state: 'OK',
  latitude: 36.1156,
  longitude: -97.0584,
} as SavedLocation;

const fetchMock = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  globalThis.fetch = fetchMock;
  (getAuth() as unknown as { currentUser: object | null }).currentUser = { uid: 'u1' };
});

describe('isCitySaved', () => {
  test('matches by city and state, ignoring case and spaces', () => {
    expect(isCitySaved([{ city: 'stillwater ', state: 'ok' }], stillwater)).toBe(true);
    expect(isCitySaved([{ city: 'Stillwater', state: 'MN' }], stillwater)).toBe(false);
    expect(isCitySaved([], stillwater)).toBe(false);
  });
});

test('cityKey is the same however the name is written', () => {
  expect(cityKey(stillwater)).toBe(cityKey({ city: ' stillwater', state: 'ok' }));
});

describe('findCity', () => {
  const result = (city: string, state: string) => ({
    displayName: `${city}, ${state}`, city, state, placeId: `${city}-${state}`, latitude: 1, longitude: 2,
  });

  test('picks the search result for the same city and state', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => [result('Stillwater', 'MN'), result('Stillwater', 'OK')],
    });

    expect((await findCity(stillwater)).placeId).toBe('Stillwater-OK');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(`query=${encodeURIComponent('Stillwater, OK')}`),
      expect.anything(),
    );
  });

  test('throws when search has no exact match', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => [result('Stillwater', 'MN')] });

    await expect(findCity(stillwater)).rejects.toThrow('Stillwater, OK');
  });
});

describe('CurrentLocationCard offer', () => {
  const state = {
    status: 'ready',
    location: stillwater,
    weather: { snapshot: { temperatureF: 50, shortForecast: 'Clear', condition: 'clear-day' } } as LocationWeather,
    alertsFailed: false,
  } as CurrentLocationState;
  const noop = () => {};

  async function render(offer?: { adding: boolean; onAdd: () => void; onDismiss: () => void }) {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <ThemeProvider>
          <CurrentLocationCard
            state={state} offer={offer} onPress={noop} onRetry={noop} onAllow={noop} onHide={noop}
          />
        </ThemeProvider>,
      );
    });
    return renderer;
  }
  const textOf = (renderer: ReactTestRenderer.ReactTestRenderer) =>
    renderer.root.findAllByType(Text).map(node => React.Children.toArray(node.props.children).join(''));
  const button = (renderer: ReactTestRenderer.ReactTestRenderer, label: string) =>
    renderer.root.findAll(node =>
      node.props.accessibilityRole === 'button' && node.props.accessibilityLabel === label
      && typeof node.props.onPress === 'function')[0];

  test('without an offer, there is no row', async () => {
    expect(textOf(await render())).not.toContain('Get alerts for Stillwater?');
  });

  test('the buttons add or dismiss the city', async () => {
    const onAdd = jest.fn();
    const onDismiss = jest.fn();
    const renderer = await render({ adding: false, onAdd, onDismiss });

    expect(textOf(renderer)).toContain('Get alerts for Stillwater?');
    button(renderer, 'Add Stillwater, OK to my places').props.onPress();
    button(renderer, 'Not now, don’t add Stillwater, OK').props.onPress();
    expect(onAdd).toHaveBeenCalled();
    expect(onDismiss).toHaveBeenCalled();
  });

  test('while adding, it says so and the buttons are disabled', async () => {
    const renderer = await render({ adding: true, onAdd: noop, onDismiss: noop });

    expect(textOf(renderer)).toContain('Adding…');
    expect(button(renderer, 'Add Stillwater, OK to my places').props.accessibilityState)
      .toMatchObject({ disabled: true, busy: true });
  });
});
