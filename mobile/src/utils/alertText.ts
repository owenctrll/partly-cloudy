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
    } else {
      sections.push(section);
    }
  }
  return sections;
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
  return splitItems(body.replace(/^\.(?=[A-Z][a-z])/, ''));
}

/** NWS `instruction` text: same hard wrapping, no section markup. */
export function cleanInstruction(instruction: string): string {
  return instruction
    .split(/\n\s*\n/)
    .map(unwrap)
    .filter(Boolean)
    .join('\n\n');
}
