import { dashboardTint, tintForCondition, tintForHour } from '../src/utils/skyTint';

describe('tintForCondition', () => {
  it('tints clear and partly cloudy skies by day and night', () => {
    expect(tintForCondition('clear-day')).toBe('day');
    expect(tintForCondition('partly-cloudy-day')).toBe('day');
    expect(tintForCondition('clear-night')).toBe('night');
    expect(tintForCondition('partly-cloudy-night')).toBe('night');
  });

  it('keeps grayer skies neutral', () => {
    for (const condition of ['cloudy', 'overcast', 'rain', 'thunderstorms', 'snow', 'fog'] as const) {
      expect(tintForCondition(condition)).toBe('cloudy');
    }
  });

  it('stays neutral while the weather is unknown', () => {
    expect(tintForCondition(undefined)).toBe('cloudy');
  });
});

describe('dashboardTint', () => {
  it('follows the current location when there is one', () => {
    expect(dashboardTint('clear-night', ['clear-day'])).toBe('night');
  });

  it('uses the first listed place with weather when there is no current location', () => {
    expect(dashboardTint(undefined, [undefined, 'clear-day', 'clear-night'])).toBe('day');
  });

  it('stays neutral while the current location is loading', () => {
    expect(dashboardTint('loading', ['clear-day'])).toBe('cloudy');
  });

  it('stays neutral with nothing to go by', () => {
    expect(dashboardTint(undefined, [])).toBe('cloudy');
    expect(dashboardTint(undefined, [undefined])).toBe('cloudy');
  });
});

describe('tintForHour', () => {
  it('is day from 7 AM until 7 PM', () => {
    expect(tintForHour(7)).toBe('day');
    expect(tintForHour(12)).toBe('day');
    expect(tintForHour(18)).toBe('day');
  });

  it('is night otherwise', () => {
    expect(tintForHour(19)).toBe('night');
    expect(tintForHour(0)).toBe('night');
    expect(tintForHour(6)).toBe('night');
  });
});
