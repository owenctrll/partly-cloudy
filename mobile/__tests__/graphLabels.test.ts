import { labelBelow, rainLabelHours, runs, tempLabelHours } from '../src/utils/graphLabels';

describe('tempLabelHours', () => {
  test('labels every third hour when the high and low already fall on one', () => {
    expect(tempLabelHours([60, 62, 64, 70, 66, 64, 58], 3)).toEqual([0, 3, 6]);
  });

  test('always labels the high, dropping a regular label right next to it', () => {
    // High at hour 2: hour 3 is dropped, hour 0 and 6 stay.
    expect(tempLabelHours([60, 64, 72, 70, 66, 64, 58], 3)).toEqual([0, 2, 6]);
  });

  test('always labels the low too', () => {
    // Low at hour 4: hour 3 is dropped.
    expect(tempLabelHours([66, 64, 62, 61, 55, 57, 70], 3)).toEqual([0, 4, 6]);
  });

  test('uses the first hour when the high repeats', () => {
    // High at hour 1 (not 2); the low is hour 0 and keeps its label.
    expect(tempLabelHours([60, 70, 70, 65], 3)).toEqual([0, 1, 3]);
  });

  test('handles no hours', () => {
    expect(tempLabelHours([], 3)).toEqual([]);
  });
});

describe('labelBelow', () => {
  test('goes below when the line beside the point rises above it', () => {
    // Screen y: smaller is higher. The next point is well above hour 0.
    expect(labelBelow([100, 80, 78], 0)).toBe(true);
  });

  test('stays above at a peak or on a gentle slope', () => {
    expect(labelBelow([90, 70, 88], 1)).toBe(false);
    expect(labelBelow([100, 98, 96], 1)).toBe(false);
  });

  test('goes below in a dip, where the line is higher on both sides', () => {
    expect(labelBelow([80, 90, 80], 1)).toBe(true);
  });
});

describe('runs', () => {
  test('groups consecutive hours', () => {
    expect(runs([false, true, true, false, true])).toEqual([[1, 2], [4, 4]]);
  });

  test('handles none and all', () => {
    expect(runs([false, false])).toEqual([]);
    expect(runs([true, true, true])).toEqual([[0, 2]]);
  });
});

describe('rainLabelHours', () => {
  test('labels the peak of each rainy stretch', () => {
    expect(rainLabelHours([10, 40, 70, 30, 10, 50, 20], 20)).toEqual([2, 5]);
  });

  test('labels the last hour of a flat peak', () => {
    expect(rainLabelHours([30, 60, 60, 60, 20], 20)).toEqual([3]);
  });

  test('skips a peak that repeats the last number shown', () => {
    // Today's Stillwater: 35% peaks three times; only the first is named.
    expect(rainLabelHours([78, 70, 66, 35, 35, 25, 35, 30, 25, 35], 20)).toEqual([0, 4]);
  });

  test('labels a repeat again once a different number came between', () => {
    expect(rainLabelHours([40, 20, 60, 20, 40], 20)).toEqual([0, 2, 4]);
  });

  test('never labels chances under the NWS threshold', () => {
    expect(rainLabelHours([5, 15, 10], 20)).toEqual([]);
  });
});
