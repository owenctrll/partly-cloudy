import { tintForCondition } from '../src/utils/skyTint';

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
