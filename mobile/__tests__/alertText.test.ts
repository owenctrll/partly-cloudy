import { cleanInstruction, parseAlertDescription, sentenceCaseLabel, splitWatchCoverage } from '../src/utils/alertText';
import alerts from './fixtures/stillwater-2026-11-02-alerts.json';

// Inputs are trimmed copies of real api.weather.gov alert descriptions.

test('template sections, lead-in line and "- " details', () => {
  const description =
    '...The Flood Warning is extended for the following rivers in Iowa...\n\n' +
    'Wapsipinicon River near De Witt 4S affecting Clinton and Scott Counties.\n\n' +
    '* WHAT...Major flooding is occurring.\n\n' +
    '* IMPACTS...At 12.5 feet, Water affects old U.S. Highway 61 near the\nriver.\n\n' +
    '* ADDITIONAL DETAILS...\n- At 7:30 AM CDT Friday the stage was 12.5 feet.\n' +
    '- Forecast...The river is expected to rise to a crest of 12.6 feet\nthis evening.\n' +
    '- Flood stage is 11.0 feet.';
  expect(parseAlertDescription(description)).toEqual([
    { text: 'The Flood Warning is extended for the following rivers in Iowa' },
    { text: 'Wapsipinicon River near De Witt 4S affecting Clinton and Scott Counties.' },
    { label: 'WHAT', text: 'Major flooding is occurring.' },
    { label: 'IMPACTS', text: 'At 12.5 feet, Water affects old U.S. Highway 61 near the river.' },
    {
      label: 'ADDITIONAL DETAILS',
      items: [
        'At 7:30 AM CDT Friday the stage was 12.5 feet.',
        'Forecast: The river is expected to rise to a crest of 12.6 feet this evening.',
        'Flood stage is 11.0 feet.',
      ],
    },
  ]);
});

test('product code dropped, split sentence rejoined, unstarred caps keys', () => {
  const description =
    'TORJAX\n\nThe National Weather Service in Jacksonville has issued a\n\n' +
    '* Tornado Warning for...\nCentral Gilchrist County in northern Florida...\n\n' +
    '* Until 500 PM EDT.\n\nHAZARD...Tornado.\n\nIMPACT...Flying debris will be dangerous.  Tree\ndamage is likely.';
  expect(parseAlertDescription(description)).toEqual([
    {
      text:
        'The National Weather Service in Jacksonville has issued a Tornado Warning for ' +
        'Central Gilchrist County in northern Florida.',
    },
    { text: 'Until 500 PM EDT.' },
    { label: 'HAZARD', text: 'Tornado.' },
    { label: 'IMPACT', text: 'Flying debris will be dangerous. Tree damage is likely.' },
  ]);
});

test('tropical star headers with item lists', () => {
  const description =
    '* LOCATIONS AFFECTED\n- Amory\n- Aberdeen\n\n' +
    '* WIND\n- Peak Wind Forecast: 10-20 mph with gusts to 45\nmph';
  expect(parseAlertDescription(description)).toEqual([
    { label: 'LOCATIONS AFFECTED', items: ['Amory', 'Aberdeen'] },
    { label: 'WIND', items: ['Peak Wind Forecast: 10-20 mph with gusts to 45 mph'] },
  ]);
});

test('marine forecast lines and dot-prefixed synopsis', () => {
  expect(parseAlertDescription('.TODAY...S wind 35 kt. Seas 13 ft.\n.SAT NIGHT...SW wind 25 kt.')).toEqual([
    { items: ['Today: S wind 35 kt. Seas 13 ft.', 'Sat night: SW wind 25 kt.'] },
  ]);
  expect(parseAlertDescription('.Due to recent heavy rainfall, water levels\nwill rise.')).toEqual([
    { text: 'Due to recent heavy rainfall, water levels will rise.' },
  ]);
});

test('sections with no blank line, or all on one line', () => {
  const description = 'High surf expected.  * WHERE...Yukon Delta Coast.\n* WHEN...Until Saturday.';
  expect(parseAlertDescription(description)).toEqual([
    { text: 'High surf expected.' },
    { label: 'WHERE', text: 'Yukon Delta Coast.' },
    { label: 'WHEN', text: 'Until Saturday.' },
  ]);
});

test('plain prose and county column tables', () => {
  expect(parseAlertDescription('IN NORTHERN FLORIDA\n\nHAMILTON              SUWANNEE\n\nLEON')).toEqual([
    { text: 'In Northern Florida' },
    { text: 'Hamilton, Suwannee' },
    { text: 'Leon' },
  ]);
});

test('"..." used as a colon, a list separator, or an ending', () => {
  const description =
    '* WHERE...South Central Ouray County in southwestern Colorado...\n' +
    'North Central San Juan County in southwestern Colorado...\n\n' +
    '* WHEN...Until noon MDT.\n\n' +
    '* ADDITIONAL DETAILS...\n- Some locations that will experience flooding include...\n' +
    'Telluride, Mountain Village and Ouray.\n' +
    '- This includes the following streams and drainages...\nBear Creek and Red Creek.';
  expect(parseAlertDescription(description)).toEqual([
    {
      label: 'WHERE',
      items: [
        'South Central Ouray County in southwestern Colorado',
        'North Central San Juan County in southwestern Colorado',
      ],
    },
    { label: 'WHEN', text: 'Until noon MDT.' },
    {
      label: 'ADDITIONAL DETAILS',
      items: [
        'Some locations that will experience flooding include: Telluride, Mountain Village and Ouray.',
        'This includes the following streams and drainages: Bear Creek and Red Creek.',
      ],
    },
  ]);
});

test('warning for several areas becomes a list', () => {
  const description =
    'The National Weather Service in Tallahassee has issued a\n\n' +
    '* Tornado Warning for...\nNorthern Leon County in Florida...\nSouthern Grady County in Georgia...';
  expect(parseAlertDescription(description)).toEqual([
    {
      text: 'The National Weather Service in Tallahassee has issued a Tornado Warning for:',
      items: ['Northern Leon County in Florida', 'Southern Grady County in Georgia'],
    },
  ]);
});

test('all-caps lead-in recased, keeping place names from the rest of the alert', () => {
  const description =
    '...RED FLAG WARNING REMAINS IN EFFECT FROM NOON TODAY TO 8 PM MDT\n' +
    'THIS EVENING FOR SLOPE AND BOWMAN COUNTIES...\n\n' +
    '.A Red Flag Warning has been issued for Bowman and Slope counties.';
  expect(parseAlertDescription(description)).toEqual([
    { text: 'Red flag warning remains in effect from noon today to 8 PM MDT this evening for Slope and Bowman counties' },
    { text: 'A Red Flag Warning has been issued for Bowman and Slope counties.' },
  ]);
});

test('hurricane statement item groups and caps prefixes', () => {
  const description =
    '* WIND\n- LATEST LOCAL FORECAST: Equivalent Tropical Storm force wind\n' +
    '- Peak Wind Forecast: 40-50 mph with gusts to 65 mph\n\n' +
    '- THREAT TO LIFE AND PROPERTY THAT INCLUDES TYPICAL FORECAST\n' +
    'UNCERTAINTY IN TRACK, SIZE AND INTENSITY: Potential for wind 39 to\n57 mph\n' +
    '- PLAN: Plan for dangerous wind.';
  expect(parseAlertDescription(description)).toEqual([
    {
      label: 'WIND',
      items: [
        'Latest local forecast: Equivalent Tropical Storm force wind',
        'Peak Wind Forecast: 40-50 mph with gusts to 65 mph',
        'Threat to life and property: Potential for wind 39 to 57 mph',
        'Plan: Plan for dangerous wind.',
      ],
    },
  ]);
});

test('links and housekeeping lines dropped', () => {
  const description =
    '* IMPACTS...Minor flooding.\n\n' +
    '* ADDITIONAL DETAILS...\n- http://www.weather.gov/safety/flood\n\n' +
    '- Additional information is available at weather.gov/flagstaff.';
  expect(parseAlertDescription(description)).toEqual([{ label: 'IMPACTS', text: 'Minor flooding.' }]);
});

test('instruction housekeeping dropped and all-caps paragraphs recased', () => {
  expect(
    cleanInstruction(
      'Turn around, don\'t drown.\n\nAdditional information is available at\nweather.gov/abq.\n\n' +
      'The next statement will be issued this evening at 830 PM MDT.\n\n' +
      'PERSONS IN THE WATCH AREA SHOULD REVIEW THEIR SAFETY PLANS.',
    ),
  ).toBe('Turn around, don\'t drown.\n\nPersons in the watch area should review their safety plans.');
});

test('instruction text is unwrapped into paragraphs', () => {
  expect(cleanInstruction('TAKE COVER NOW! Move to a basement or an\ninterior room.\n\nAvoid windows.')).toBe(
    'TAKE COVER NOW! Move to a basement or an interior room.\n\nAvoid windows.',
  );
});

test('section labels are shown in sentence case', () => {
  expect(sentenceCaseLabel('WHAT')).toBe('What');
  expect(sentenceCaseLabel('ADDITIONAL DETAILS')).toBe('Additional details');
  expect(sentenceCaseLabel(' PRECAUTIONARY/PREPAREDNESS ACTIONS')).toBe('Precautionary/preparedness actions');
});

describe('a real Tornado Watch (Stillwater, Nov 2 2026)', () => {
  const watch = alerts['Tornado Watch'].description;

  test('takes the county and city lists out of the description', () => {
    const { description, coverage } = splitWatchCoverage(watch);
    expect(description).not.toContain('CANADIAN');
    expect(coverage?.summary).toBe('Covers 47 counties in Oklahoma and Texas');
    expect(parseAlertDescription(description)).toEqual([
      { text: 'The National Weather Service has issued Tornado Watch 701 in effect until 10 PM CST this evening.' },
    ]);
  });

  test('keeps each county under its region, including the last in a row', () => {
    const { groups } = splitWatchCoverage(watch).coverage!;
    expect(groups[0]).toEqual({
      label: 'Central Oklahoma',
      names: [
        'Canadian', 'Cleveland', 'Grady', 'Kingfisher', 'Lincoln', 'Logan',
        'McClain', 'Oklahoma', 'Payne', 'Pottawatomie',
      ],
    });
    expect(groups.find(group => group.label === 'Western Oklahoma')?.names).toContain('Roger Mills');
    expect(groups.flatMap(group => group.names)).toHaveLength(47);
  });

  test('capitalizes the cities', () => {
    const { cities } = splitWatchCoverage(watch).coverage!;
    expect(cities).toEqual(expect.arrayContaining(['Stillwater', 'Oklahoma City', 'Sheppard AFB', 'Yukon']));
    expect(cities).toHaveLength(95);
    expect(cities.every(city => /^[A-Z]/.test(city))).toBe(true);
  });

  test('other alerts come back unchanged, with no coverage', () => {
    const statement = alerts['Special Weather Statement'].description;
    expect(splitWatchCoverage(statement)).toEqual({ description: statement });
  });

  test('says "1 county" and handles one state', () => {
    const { coverage } = splitWatchCoverage(
      'TORNADO WATCH 5\n\nIN KANSAS THIS WATCH INCLUDES 1 COUNTY\n\nIN EASTERN KANSAS\n\nJOHNSON',
    );
    expect(coverage?.summary).toBe('Covers 1 county in Kansas');
  });

  test('parishes aren’t called counties', () => {
    const { coverage } = splitWatchCoverage(
      'IN LOUISIANA THIS WATCH INCLUDES 2 PARISHES\n\nIN NORTHERN LOUISIANA\n\nCADDO                 BOSSIER',
    );
    expect(coverage?.summary).toBe('Covers 2 areas in Louisiana');
    expect(coverage?.groups[0].names).toEqual(['Caddo', 'Bossier']);
  });
});

test('a real Special Weather Statement reads cleanly', () => {
  expect(parseAlertDescription(alerts['Special Weather Statement'].description)).toEqual([
    {
      text:
        'At 131 PM CST, Doppler radar was tracking a strong thunderstorm 7 miles northeast of Coyle, ' +
        'moving northeast at 40 mph.',
    },
    { label: 'HAZARD', text: 'Penny size hail.' },
    { label: 'SOURCE', text: 'Radar indicated.' },
    { label: 'IMPACT', text: 'Minor damage to outdoor objects is possible.' },
    {
      text:
        'Locations impacted include: Stillwater, Perkins, Morrison, Glencoe, Tryon, Ripley, Quay, ' +
        'Lake Carl Blackwell, and Ingalls.',
    },
  ]);
});

test('a table row’s end is a comma, like the gaps between its names', () => {
  expect(parseAlertDescription('GRADY                 KINGFISHER\nLOGAN                 MCCLAIN')).toEqual([
    { text: 'Grady, Kingfisher, Logan, McClain' },
  ]);
});

test('state names and the NWS keep their capitals in all-caps sentences', () => {
  expect(parseAlertDescription('THE NATIONAL WEATHER SERVICE ISSUED A TORNADO WATCH FOR NEW MEXICO AND THE REST OF THE AREA')).toEqual([
    { text: 'The National Weather Service issued a Tornado Watch for New Mexico and the rest of the area' },
  ]);
});
