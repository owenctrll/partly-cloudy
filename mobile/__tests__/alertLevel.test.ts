import { alertLevel, compareAlerts } from '../src/utils/alertLevel';

describe('alertLevel', () => {
  it('makes warnings and emergencies "Take action"', () => {
    for (const event of ['Tornado Warning', 'Severe Thunderstorm Warning', 'Extreme Heat Warning',
      'Tornado Emergency', 'Flash Flood Emergency', 'Civil Emergency Message']) {
      expect(alertLevel(event)).toBe('act');
    }
  });

  it('makes watches "Be prepared"', () => {
    for (const event of ['Tornado Watch', 'Flood Watch', 'Winter Storm Watch']) {
      expect(alertLevel(event)).toBe('prepare');
    }
  });

  it('makes everything else "Be aware"', () => {
    for (const event of ['Wind Advisory', 'Coastal Flood Advisory', 'Special Weather Statement',
      'Hazardous Weather Outlook', 'Air Quality Alert', 'Weather alert']) {
      expect(alertLevel(event)).toBe('aware');
    }
  });

  it('matches whole words only', () => {
    expect(alertLevel('Watchtower Statement')).toBe('aware');
  });
});

describe('compareAlerts', () => {
  it('puts a warning before a watch even when the watch is more severe', () => {
    const watch = { headline: 'Tornado Watch', severity: 'extreme' as const };
    const warning = { headline: 'Flood Warning', severity: 'moderate' as const };
    expect([watch, warning].sort(compareAlerts)).toEqual([warning, watch]);
  });

  it('orders by severity within a level', () => {
    const minor = { headline: 'Wind Advisory', severity: 'minor' as const };
    const moderate = { headline: 'Dense Fog Advisory', severity: 'moderate' as const };
    expect([minor, moderate].sort(compareAlerts)).toEqual([moderate, minor]);
  });
});
