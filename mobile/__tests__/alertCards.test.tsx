import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { AlertDetailCard } from '../src/components/AlertDetailCard';
import { AlsoActiveAlerts } from '../src/components/AlsoActiveAlerts';
import { lightColors } from '../src/constants/theme';
import { ThemeProvider } from '../src/theme/ThemeContext';
import { parseAlertDescription, splitWatchCoverage } from '../src/utils/alertText';
import type { WeatherAlert } from '../src/types';
import fixtures from './fixtures/stillwater-2026-11-02-alerts.json';

const toAlert = (raw: { event: string; description: string; instruction: string | null; ends: string | null; expires: string; effective: string }): WeatherAlert => {
  const { description, coverage } = splitWatchCoverage(raw.description);
  return {
    id: raw.event,
    locationId: 'stillwater',
    severity: 'extreme',
    headline: raw.event,
    sections: parseAlertDescription(description),
    ...(coverage ? { coverage } : {}),
    ...(raw.instruction ? { instruction: raw.instruction } : {}),
    effective: raw.effective,
    expires: raw.expires,
    ...(raw.ends ? { ends: raw.ends } : {}),
  };
};
const watch = toAlert(fixtures['Tornado Watch']);
const statement = toAlert(fixtures['Special Weather Statement']);

async function render(element: React.ReactElement) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<ThemeProvider>{element}</ThemeProvider>);
  });
  return renderer;
}
const textOf = (renderer: ReactTestRenderer.ReactTestRenderer) =>
  renderer.root.findAllByType(Text).map(node => React.Children.toArray(node.props.children).join(''));
const press = async (renderer: ReactTestRenderer.ReactTestRenderer, label: string) => {
  const target = renderer.root.findAll(node =>
    typeof node.props.onPress === 'function' &&
    node.findAllByType(Text).some(text => React.Children.toArray(text.props.children).join('').startsWith(label)),
  )[0];
  await ReactTestRenderer.act(async () => target.props.onPress());
};

describe('color follows the level, not the NWS severity', () => {
  const borderOf = (renderer: ReactTestRenderer.ReactTestRenderer) =>
    StyleSheet.flatten(renderer.root.findAllByType(View)[0].props.style).borderColor;

  test.each([
    ['Tornado Warning', 'extreme'],
    ['Tornado Watch', 'severe'],
    ['Special Weather Statement', 'moderate'],
  ] as const)('%s', async (headline, key) => {
    // Every one rated Extreme, as NWS rated today's Tornado Watch.
    const renderer = await render(
      <AlertDetailCard alert={{ ...watch, headline, severity: 'extreme' }} place="Stillwater" />,
    );
    expect(borderOf(renderer)).toBe(lightColors.severity[key]);
  });
});

describe('a watch that only lists places', () => {
  test('explains itself and says what to do, labeled as general advice', async () => {
    const shown = textOf(await render(<AlertDetailCard alert={watch} place="Stillwater" />));
    expect(shown).toContain('Tornadoes are possible in and near Stillwater.');
    expect(shown).toContain('Keep your phone on. If a Tornado Warning is issued, take shelter right away.');
    expect(shown).toContain('A mobile home or vehicle isn’t safe, so plan how you’d get to a sturdy building.');
    expect(shown).toContain('General safety advice. This alert didn’t include instructions.');
    expect(shown.join(' ')).not.toContain('following areas');
  });

  test('the full alert folds the places until asked', async () => {
    const renderer = await render(<AlertDetailCard alert={watch} place="Stillwater" />);
    await press(renderer, 'Read the full alert');
    expect(textOf(renderer)).toContain('Covers 47 counties in Oklahoma and Texas');
    expect(textOf(renderer)).not.toContain('Central Oklahoma');

    await press(renderer, 'Covers 47 counties');
    expect(textOf(renderer)).toContain('Central Oklahoma');
    expect(textOf(renderer).join(' ')).toContain('Stillwater, Stroud');
  });
});

describe('an alert with its own words', () => {
  test('keeps them, with no general advice', async () => {
    const shown = textOf(await render(<AlertDetailCard alert={statement} place="Stillwater" />));
    expect(shown).toContain('If outdoors, consider seeking shelter inside a building.');
    expect(shown.join(' ')).toContain('Doppler radar was tracking');
    expect(shown).not.toContain('General safety advice. This alert didn’t include instructions.');
  });

  test('a watch with its own instructions doesn’t get ours', async () => {
    const shown = textOf(await render(
      <AlertDetailCard alert={{ ...watch, instruction: 'Listen to local officials.' }} place="Stillwater" />,
    ));
    expect(shown).toContain('Listen to local officials.');
    expect(shown).not.toContain('Keep your phone on. If a Tornado Warning is issued, take shelter right away.');
  });
});

test('an unknown alert with no instructions just leaves that section out', async () => {
  const shown = textOf(await render(
    <AlertDetailCard alert={{ ...statement, headline: 'Air Quality Alert', instruction: undefined }} place="Stillwater" />,
  ));
  expect(shown).not.toContain('What to do');
});

describe('other active alerts', () => {
  test('list their name, then open on tap without repeating it', async () => {
    const renderer = await render(<AlsoActiveAlerts alerts={[statement]} place="Stillwater" />);
    expect(textOf(renderer)).toContain('Also active');
    expect(textOf(renderer)).toContain('Special Weather Statement');
    expect(textOf(renderer).join(' ')).not.toContain('Doppler radar');

    await press(renderer, 'Special Weather Statement');
    expect(textOf(renderer).join(' ')).toContain('Doppler radar');
    expect(textOf(renderer).filter(text => text === 'Special Weather Statement')).toHaveLength(1);
  });

  test('show nothing when there are none', async () => {
    expect(textOf(await render(<AlsoActiveAlerts alerts={[]} place="Stillwater" />))).toEqual([]);
  });
});
