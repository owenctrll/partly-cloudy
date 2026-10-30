import { compassName, rainWords, windArrowIcon, windWords } from '../src/utils/weatherWords';

describe('rainWords', () => {
  it('uses the NWS wording at each step', () => {
    expect(rainWords(0)).toBe('Unlikely');
    expect(rainWords(19)).toBe('Unlikely');
    expect(rainWords(20)).toBe('Slight chance');
    expect(rainWords(30)).toBe('Possible');
    expect(rainWords(50)).toBe('Possible');
    expect(rainWords(60)).toBe('Likely');
    expect(rainWords(70)).toBe('Likely');
    expect(rainWords(80)).toBe('Expected');
    expect(rainWords(100)).toBe('Expected');
  });
});

describe('windWords', () => {
  it('goes from calm to very windy', () => {
    expect(windWords(0)).toBe('Calm');
    expect(windWords(3)).toBe('Light');
    expect(windWords(7)).toBe('Light');
    expect(windWords(15)).toBe('Breezy');
    expect(windWords(24)).toBe('Breezy');
    expect(windWords(30)).toBe('Windy');
    expect(windWords(40)).toBe('Very windy');
  });
});

describe('windArrowIcon', () => {
  it('points where the wind is going, opposite where it comes from', () => {
    expect(windArrowIcon('S')).toBe('wind-direction-n');
    expect(windArrowIcon('SE')).toBe('wind-direction-nw');
    expect(windArrowIcon('W')).toBe('wind-direction-e');
    expect(windArrowIcon('NE')).toBe('wind-direction-sw');
  });

  it("uses the nearest arrow for a forecast's sixteen-point direction", () => {
    expect(windArrowIcon('SSE')).toBe('wind-direction-n');
    expect(windArrowIcon('ENE')).toBe('wind-direction-w');
    expect(windArrowIcon('NNW')).toBe('wind-direction-s');
  });

  it('has no arrow for an unknown direction', () => {
    expect(windArrowIcon('')).toBeNull();
    expect(windArrowIcon('VRB')).toBeNull();
  });
});

describe('compassName', () => {
  it('spells out the direction', () => {
    expect(compassName('SE')).toBe('southeast');
    expect(compassName('SSE')).toBe('south-southeast');
    expect(compassName('')).toBe('');
  });
});
