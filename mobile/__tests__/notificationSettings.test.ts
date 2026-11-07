import { DEFAULT_NOTIFICATION_SETTINGS, readStoredSettings } from '../src/settings/NotificationSettingsContext';
import { notifiesFor } from '../src/utils/alertLevel';

describe('readStoredSettings', () => {
  test('fills in defaults for anything not saved', () => {
    expect(readStoredSettings({})).toEqual(DEFAULT_NOTIFICATION_SETTINGS);
  });

  test('keeps a saved alert level', () => {
    expect(readStoredSettings({ notifyFor: 'aware' }).notifyFor).toBe('aware');
  });

  test.each([
    ['extreme', 'act'],
    ['severe', 'prepare'],
    ['moderate', 'aware'],
    ['minor', 'aware'],
  ] as const)('moves an old minimum severity of %s to %s', (minimumSeverity, notifyFor) => {
    const settings = readStoredSettings({ minimumSeverity });
    expect(settings.notifyFor).toBe(notifyFor);
    expect(settings).not.toHaveProperty('minimumSeverity');
  });

  test('keeps the other saved choices when moving an old setting', () => {
    const settings = readStoredSettings({
      minimumSeverity: 'extreme',
      enabled: false,
      channels: { push: false, email: true },
      locations: { abc: false },
    });
    expect(settings).toEqual({
      enabled: false,
      notifyFor: 'act',
      channels: { push: false, email: true },
      locations: { abc: false },
      favorites: [],
      favoritesOnly: false,
    });
  });

  test('preserves saved favorite locations', () => {
    const settings = readStoredSettings({
      favorites: ['location-1', 'location-2'],
    });

    expect(settings.favorites).toEqual(['location-1', 'location-2']);
  });

  test('preserves the favorites-only setting', () => {
    const settings = readStoredSettings({
      favoritesOnly: true,
    });

    expect(settings.favoritesOnly).toBe(true);
  });

});

describe('notifiesFor', () => {
  test('Take action only skips watches and advisories', () => {
    expect(notifiesFor('act', 'act')).toBe(true);
    expect(notifiesFor('prepare', 'act')).toBe(false);
    expect(notifiesFor('aware', 'act')).toBe(false);
  });

  test('warnings and watches skips advisories', () => {
    expect(notifiesFor('act', 'prepare')).toBe(true);
    expect(notifiesFor('prepare', 'prepare')).toBe(true);
    expect(notifiesFor('aware', 'prepare')).toBe(false);
  });

  test('all alerts includes everything', () => {
    expect(notifiesFor('aware', 'aware')).toBe(true);
    expect(notifiesFor('act', 'aware')).toBe(true);
  });
});
