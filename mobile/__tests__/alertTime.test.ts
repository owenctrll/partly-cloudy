import { alertEnds, describeWhen, formatRange, formatUntil, hasTime, timeLeft } from '../src/utils/alertTime';

// Local times, so the tests don't depend on the machine's time zone. \s
// matches the narrow space some locales put before AM/PM.
const now = new Date(2026, 9, 29, 18, 52); // Thu, Oct 29, 6:52 PM
const at = (day: number, hour: number, minute = 0) => new Date(2026, 9, day, hour, minute).toISOString();

describe('formatUntil', () => {
  it('gives just the time for later today', () => {
    expect(formatUntil(at(29, 19, 45), now)).toMatch(/^until 7:45\sPM$/);
  });

  it('says tomorrow for the next day', () => {
    expect(formatUntil(at(30, 6), now)).toMatch(/^until tomorrow 6:00\sAM$/);
  });

  it('gives the weekday later this week', () => {
    expect(formatUntil(at(31, 13), now)).toMatch(/^until Sat 1:00\sPM$/);
  });

  it('gives the date a week or more out', () => {
    expect(formatUntil(at(36, 9), now)).toMatch(/^until Nov 5, 9:00\sAM$/);
  });
});

describe('describeWhen', () => {
  it('says yesterday for the day before', () => {
    expect(describeWhen(at(28, 21), now)).toMatch(/^yesterday 9:00\sPM$/);
  });
});

describe('timeLeft', () => {
  const started = at(29, 18, 52);

  it('counts minutes in the last hour', () => {
    const left = timeLeft(started, at(29, 19, 30), new Date(2026, 9, 29, 18, 52));
    expect(left.text).toBe('38 minutes left');
    expect(left.fraction).toBe(0);
  });

  it('counts hours after that, and how far through it is', () => {
    const left = timeLeft(started, at(29, 23, 52), new Date(2026, 9, 29, 21, 22));
    expect(left.text).toBe('3 hours left');
    expect(left.fraction).toBeCloseTo(0.5);
  });

  it('counts days for long alerts', () => {
    expect(timeLeft(started, at(33, 18, 52), now).text).toBe('4 days left');
  });

  it('says ending now at the end, and never goes past a full bar', () => {
    const left = timeLeft(started, at(29, 18, 52), new Date(2026, 9, 29, 19, 0));
    expect(left.text).toBe('Ending now');
    expect(left.fraction).toBe(1);
  });
});

describe('alertEnds', () => {
  it('uses when the hazard ends, not when the message expires', () => {
    expect(alertEnds({ ends: at(30, 17), expires: at(30, 7) })).toBe(at(30, 17));
  });

  it('falls back to expires when there is no end time', () => {
    expect(alertEnds({ expires: at(30, 7) })).toBe(at(30, 7));
  });
});

describe('formatRange', () => {
  it('gives the end as just a time within one day', () => {
    expect(formatRange(at(26, 10), at(26, 19), now)).toMatch(/^Mon 10:00\sAM to 7:00\sPM$/);
  });

  it('names both days when it crosses midnight', () => {
    expect(formatRange(at(28, 21), at(29, 6), now)).toMatch(/^yesterday 9:00\sPM to today 6:00\sAM$/);
  });

  it('gives one time when it ended the moment it started', () => {
    expect(formatRange(at(25, 6, 43), at(25, 6, 43), now)).toMatch(/^Sun 6:43\sAM$/);
  });

  it('says when it ended when the start is unknown', () => {
    expect(formatRange(undefined, at(26, 19), now)).toMatch(/^Ended Mon 7:00\sPM$/);
  });
});

describe('missing end times', () => {
  // The backend sends '' when the NWS leaves a time out.
  test('hasTime only accepts a real time', () => {
    expect(hasTime('2026-10-30T19:45:00-05:00')).toBe(true);
    expect(hasTime('')).toBe(false);
    expect(hasTime(undefined)).toBe(false);
    expect(hasTime('not a date')).toBe(false);
  });

  test('formatUntil says there is no end time instead of "Invalid Date"', () => {
    expect(formatUntil('')).toBe('no end time given');
  });

  test('timeLeft says there is no end time instead of "NaN days left"', () => {
    expect(timeLeft('2026-10-30T18:00:00-05:00', '')).toEqual({ text: 'No end time given', fraction: 0 });
  });
});
