import { formatUntil } from '../src/utils/alertTime';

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
