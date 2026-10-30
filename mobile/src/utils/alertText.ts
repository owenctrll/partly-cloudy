import type { AlertSection } from '../types';

// NWS alert descriptions are plain-text bulletins written by local offices,
// not structured data. The common layouts (sampled from live alerts):
//
//   * WHAT...Major flooding is occurring.      most warnings/advisories
//   HAZARD...Tornado.                          tornado/SPS warnings
//   * WIND                                     tropical products: a caps
//   - Peak Wind Forecast: 10-20 mph            header, then "- " items
//   .TODAY...S wind 35 kt. Seas 13 ft.         marine forecasts
//   ...The Flood Warning is extended...        lead-in summary line
//
// plus plain prose (air quality, watches). Text is hard-wrapped at ~70
// chars, and some products open with a bare product code ("TORJAX").
// Anything that doesn't match a known pattern falls through as a plain
// paragraph, so an unfamiliar format still reads fine — just unlabeled.
//
// After parsing, tidySections() cleans up the text itself: "..." used as
// a colon or list separator, all-caps lines (watches, Red Flag lead-ins),
// and links/boilerplate that can't be acted on in the app.

// "WHAT...rest", "* ADDITIONAL DETAILS...rest", "HAZARD...rest".
const KEY_LINE = /^([A-Z][A-Z /&-]{1,40}?)\.\.\.\s*([\s\S]*)$/;
// "* WIND" or "* LOCATIONS AFFECTED" on its own line (starred only).
const STAR_HEADER = /^([A-Z][A-Z /&-]{1,40})(?:\n([\s\S]*))?$/;
// "- item" or ".TODAY...item" starts a list item. (A lone leading dot on a
// sentence, ".Due to recent rain...", is a synopsis, not an item.)
const ITEM_START = /^(- |\.[A-Z][A-Z ]*\.\.\.)/;
const PRODUCT_CODE = /^[A-Z0-9]{4,10}$/;

/** Joins hard-wrapped lines; wide column gaps (county tables) become commas. */
function unwrap(text: string): string {
  return text
    .replace(/\s*\n\s*/g, ' ')
    .replace(/ {3,}/g, ', ')
    .replace(/ {2}/g, ' ')
    .trim();
}

function cleanItem(line: string): string {
  if (line.startsWith('- ')) return unwrap(line.slice(2));
  // ".TODAY...S wind 35 kt." -> "Today: S wind 35 kt."
  const marine = line.match(/^\.([A-Z][A-Z ]*?)\.\.\.\s*([\s\S]*)$/);
  if (marine) {
    const when = marine[1].charAt(0) + marine[1].slice(1).toLowerCase();
    return `${when}: ${unwrap(marine[2])}`;
  }
  return unwrap(line);
}

/** Splits a block into lead text and list items (with wrapped continuations). */
function splitItems(body: string): Pick<AlertSection, 'text' | 'items'> {
  const lead: string[] = [];
  const items: string[] = [];
  for (const line of body.split('\n').map(l => l.trim())) {
    if (ITEM_START.test(line)) items.push(line);
    else if (items.length > 0) items[items.length - 1] += `\n${line}`;
    else lead.push(line);
  }
  const text = unwrap(lead.join('\n'));
  return {
    ...(text ? { text } : {}),
    ...(items.length ? { items: items.map(cleanItem) } : {}),
  };
}

// Uppercase words that stay uppercase when an all-caps line is recased.
const KEEP_UPPER = new Set([
  'AM', 'PM', 'NWS', 'US', 'USA', 'UTC',
  'EDT', 'EST', 'CDT', 'CST', 'MDT', 'MST', 'PDT', 'PST', 'AKDT', 'AKST', 'HST', 'HDT',
]);

// Links and housekeeping lines — not tappable or useful in the app.
const NOISE = /^(?:(?:https?:\/\/|www\.)\S+|Additional information is available at\b.*|The next statement will be issued\b.*)$/i;

function isMostlyCaps(text: string): boolean {
  const letters = text.replace(/[^A-Za-z]/g, '');
  return letters.length >= 4 && text.replace(/[^A-Z]/g, '').length / letters.length > 0.7;
}

/**
 * Words the alert writes capitalized mid-sentence ("for Bowman and Slope
 * counties"), lowercased — so recasing "SLOPE AND BOWMAN COUNTIES" can
 * keep the place names capitalized.
 */
function findProperNouns(description: string): Set<string> {
  const names = new Set<string>();
  for (const match of unwrap(description).matchAll(/\b[a-z]+,? ([A-Z][a-z]+)/g)) {
    names.add(match[1].toLowerCase());
  }
  return names;
}

const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/**
 * All-caps text to sentence case. A whole line that's a short comma list
 * ("HAMILTON, SUWANNEE", a watch's county table) is title-cased instead,
 * since those are all names.
 */
function recase(text: string, properNouns: Set<string>, wholeLine = true): string {
  const isNameList = wholeLine && text.split(',').every(part => part.trim().split(/\s+/).length <= 3);
  const words = text.replace(/[A-Za-z][A-Za-z']*/g, word => {
    if (KEEP_UPPER.has(word)) return word;
    const lower = word.toLowerCase();
    return isNameList || properNouns.has(lower) ? capitalize(lower) : lower;
  });
  // Capitalize the start of each sentence.
  return words.replace(/(^|[.!?]\s+)([a-z])/g, (_, before, letter) => before + letter.toUpperCase());
}

/**
 * What a leftover mid-line "..." becomes: a space before a number ("Fire
 * Zone...274"), a period before a sentence ("Astor...Moderate flooding is
 * forecast."), otherwise a comma ("Low Humidities...Warm Temperatures").
 */
function dotsSeparator(rest: string): string {
  if (/^\d/.test(rest)) return ' ';
  const segment = rest.split('...')[0];
  const lowercaseWords = segment.match(/\b[a-z]{2,}\b/g)?.length ?? 0;
  return /^[A-Z]/.test(rest) && /\.$/.test(segment.trim()) && lowercaseWords >= 2 ? '. ' : ', ';
}

/** "..." as NWS uses it inside a line: a colon, a pause, or the end. */
function tidyDots(text: string): string {
  return text
    // "Some locations ... include... Durango" -> "include: Durango"
    .replace(/\b(include|includes|including|following [a-z ,]+?)\.\.\.\s*/gi, '$1: ')
    // "Tornado Warning for... Central Gilchrist" -> "for Central Gilchrist"
    .replace(/\b(for|in|near|to)\.\.\.\s*/g, '$1 ')
    // "Forecast...The river" -> "Forecast: The river"
    .replace(/^([A-Z][A-Za-z ]{0,30}?)\.\.\.(?=[A-Z])/, '$1: ')
    // Trailing "..." ends the sentence.
    .replace(/\s*\.\.\.$/, '.')
    .replace(/\s*\.\.\.\s*(?=\S)/g, (match, offset: number, whole: string) =>
      dotsSeparator(whole.slice(offset + match.length)),
    );
}

// Two or more "<area>..." segments, e.g. "South Central Ouray County in
// southwestern Colorado... North Central San Juan County in ...".
const AREA_LIST = /^(?:[^.]+?\.\.\.\s*){2,}$/;
const AREA_SPLIT = /\s*\.\.\.\s*/;

/** Turns "...for... Area A... Area B..." text into lead text + area items. */
function splitAreaList(section: AlertSection): AlertSection {
  if (!section.text || section.items) return section;
  const intro = section.text.match(/^(.*?\bfor)\.\.\.\s*(.*)$/);
  const list = intro ? intro[2] : section.text;
  if (!AREA_LIST.test(list)) return section;
  const items = list.split(AREA_SPLIT).filter(Boolean);
  return {
    ...(section.label ? { label: section.label } : {}),
    ...(intro ? { text: `${intro[1]}:` } : {}),
    items,
  };
}

// Hurricane statements prefix items with long caps labels, e.g.
// "THREAT TO LIFE AND PROPERTY THAT INCLUDES TYPICAL FORECAST UNCERTAINTY
// IN TRACK, SIZE AND INTENSITY: Potential for wind 39 to 57 mph".
const THREAT_PREFIX = /^THREAT TO LIFE AND PROPERTY THAT INCLUDES[^:]*:/;
const CAPS_PREFIX = /^([A-Z][A-Z ,/&-]{3,}):\s/;

function tidyLine(line: string, properNouns: Set<string>): string {
  let tidied = tidyDots(line).replace(THREAT_PREFIX, 'Threat to life and property:');
  const prefix = tidied.match(CAPS_PREFIX);
  if (prefix) tidied = `${recase(prefix[1], properNouns, false)}: ${tidied.slice(prefix[0].length)}`;
  return isMostlyCaps(tidied) ? recase(tidied, properNouns) : tidied;
}

function tidySections(sections: AlertSection[], properNouns: Set<string>): AlertSection[] {
  const tidied: AlertSection[] = [];
  for (const raw of sections) {
    const section = splitAreaList(raw);
    const text = section.text && !NOISE.test(section.text) ? tidyLine(section.text, properNouns) : undefined;
    const items = section.items?.filter(item => !NOISE.test(item)).map(item => tidyLine(item, properNouns));
    if (!text && !items?.length) continue; // label with nothing left under it
    tidied.push({
      ...(section.label ? { label: section.label } : {}),
      ...(text ? { text } : {}),
      ...(items?.length ? { items } : {}),
    });
  }
  return tidied;
}

export function parseAlertDescription(description: string): AlertSection[] {
  const paragraphs = description
    // Some offices don't leave a blank line before "* " sections, and a few
    // send everything on one line with double spaces between sections.
    .replace(/(\n| {2,})(?=\* [A-Z])/g, '\n\n')
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(Boolean);
  if (paragraphs.length > 1 && PRODUCT_CODE.test(paragraphs[0])) {
    paragraphs.shift();
  }

  const sections: AlertSection[] = [];
  for (const paragraph of paragraphs) {
    const starred = paragraph.startsWith('* ');
    const body = starred ? paragraph.slice(2) : paragraph;
    const section = parseParagraph(body, starred);

    // "...has issued a" + "* Tornado Warning for..." is one sentence split
    // across a bullet — join them back up.
    const prev = sections[sections.length - 1];
    if (
      starred && !section.label && !section.items && section.text &&
      prev && !prev.label && !prev.items && prev.text && /[a-z]$/.test(prev.text)
    ) {
      prev.text += ` ${section.text}`;
    } else if (
      // Hurricane statements put blank lines between groups of "- " items
      // under one "* WIND" header; keep them in that section.
      paragraph.startsWith('- ') && !section.label && !section.text && section.items &&
      prev?.label && prev.items
    ) {
      prev.items.push(...section.items);
    } else {
      sections.push(section);
    }
  }
  return tidySections(sections, findProperNouns(description));
}

function parseParagraph(body: string, starred: boolean): AlertSection {
  // "...The Flood Warning is extended..." — drop the wrapping dots.
  if (body.startsWith('...')) {
    return { text: unwrap(body.replace(/^\.{3}|\.{3}$/g, '')) };
  }

  const key = body.match(KEY_LINE);
  if (key) return { label: key[1].trim(), ...splitItems(key[2]) };

  const header = starred ? body.match(STAR_HEADER) : null;
  if (header) return { label: header[1].trim(), ...splitItems(header[2] ?? '') };

  // ".Due to recent heavy rainfall..." synopsis — drop the lone dot.
  return splitItems(body.replace(/^\.(?=[A-Z][a-z]|A\s)/, ''));
}

/**
 * NWS `instruction` text: same hard wrapping, no section markup.
 * Paragraphs are separated by a blank line; links and housekeeping lines
 * ("The next statement will be issued...") are dropped.
 */
export function cleanInstruction(instruction: string): string {
  const properNouns = findProperNouns(instruction);
  return instruction
    .split(/\n\s*\n/)
    .map(unwrap)
    .filter(paragraph => paragraph && !NOISE.test(paragraph))
    .map(paragraph => (isMostlyCaps(paragraph) ? recase(paragraph, properNouns) : paragraph))
    .join('\n\n');
}

/**
 * NWS section labels come in capitals ("WHAT", "ADDITIONAL DETAILS"); the
 * app shows them in sentence case like its other labels.
 */
export function sentenceCaseLabel(label: string): string {
  const lower = label.trim().toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}
