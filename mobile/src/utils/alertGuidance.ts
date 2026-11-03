// Plain explanations for common watches, written for this app and based on
// the NWS's own safety advice. NWS often sends no instructions with a watch,
// which leaves people with "Be prepared" and nothing about how. Its own words
// always come first: this only fills in what's missing, and the card labels
// it as general advice.
//
// Checked line by line against these on 2026-11-03. Please check here before
// changing the wording, and leave out anything they don't support:
// - weather.gov/safety/tornado-ww and /tornado-during
// - weather.gov/safety/thunderstorm-ww and /thunderstorm-during
// - weather.gov/safety/flood-watch-warning, /flood-before and /flood-during
// - weather.gov/safety/winter-before and /winter-ww
// - weather.gov/safety/hurricane-ww and /hurricane-plan
// - weather.gov/mob/tropical_prepare (securing things outdoors)
// "Changing travel plans" before a winter storm is our own step back from NWS's
// advice to delay travel in a warning.

interface AlertGuidance {
  // Only for watches whose description is just a list of places.
  happening?: (place: string) => string;
  whatToDo: string[];
}

const GUIDANCE: Record<string, AlertGuidance> = {
  'Tornado Watch': {
    happening: place => `Tornadoes are possible in and near ${place}.`,
    whatToDo: [
      'Know where you’d take shelter: an interior room on the lowest floor of a sturdy building.',
      'A mobile home or vehicle isn’t safe, so plan how you’d get to a sturdy building.',
      'Keep your phone on. If a Tornado Warning is issued, take shelter right away.',
    ],
  },
  'Severe Thunderstorm Watch': {
    happening: place => `Severe thunderstorms are possible in and near ${place}.`,
    whatToDo: [
      'Stay alert to the weather and be ready to head indoors.',
      'If a Severe Thunderstorm Warning is issued, move inside a sturdy building, away from windows. Get out of a mobile home, which strong winds can blow over.',
    ],
  },
  'Flash Flood Watch': {
    whatToDo: [
      'Know how you’d get to higher ground quickly, especially in a flood-prone or low-lying area.',
      'If a Flash Flood Warning is issued and you’re in a flood-prone area, move to higher ground right away. Never drive through flooded roads.',
    ],
  },
  'Flood Watch': {
    whatToDo: [
      'Know how you’d get to higher ground if water starts to rise.',
      'Never drive through flooded roads.',
    ],
  },
  'Winter Storm Watch': {
    whatToDo: [
      'Check your supplies and think about changing any travel plans.',
      'If you have to travel, keep a winter emergency kit in your car.',
    ],
  },
  'Hurricane Watch': {
    whatToDo: [
      'Finish preparing your home and supplies, and review your evacuation plan.',
      'Follow any evacuation orders from local officials.',
    ],
  },
  'Tropical Storm Watch': {
    whatToDo: [
      'Secure anything loose outdoors and check your supplies.',
      'Follow any instructions from local officials.',
    ],
  },
};

export function alertGuidance(event: string): AlertGuidance | undefined {
  return GUIDANCE[event];
}
