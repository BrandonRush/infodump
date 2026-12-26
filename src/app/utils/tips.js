import { UNREACHABLE } from './format';

/**
 * What a row's `tip` says about its value, or undefined. (A `tip` is
 * `(value, note) => text` on the row, where `note` is the extra word a chip
 * can carry; a tip that throws says nothing.)
 */
export function tipFor(row, value, note) {
  try {
    const text = row?.tip?.(value, note);
    return typeof text === 'string' && text !== '' ? text : undefined;
  } catch {
    return undefined;
  }
}

/** A `tip` for a row that asks Cloudflare: says why there may be no answer. */
export const unreachable = value =>
  value === UNREACHABLE
    ? 'Nothing answered. An ad or tracker blocker can stop the request, and so can being offline.'
    : undefined;

/**
 * A `tip` for a row whose value is one of a few coded words ("h12",
 * "coarse"): says what the word means. A list of them says each.
 */
export const meanings = table => {
  const say = key => (Object.hasOwn(table, key) ? table[key] : undefined);

  return value => {
    if (!Array.isArray(value)) return say(String(value));

    const said = value
      .map(item => {
        const meaning = say(String(item));
        return meaning && `${item}: ${meaning}`;
      })
      .filter(Boolean);
    return said.length > 0 ? said.join('; ') : undefined;
  };
};

/**
 * A `tip` for a consistency check: what a tick, a cross (with its few words
 * on what disagreed) or a question mark means.
 */
export const agreement = (value, note) => {
  if (value === true) return 'Agrees: nothing here for a website to notice.';
  if (value === false) {
    return `Doesn’t agree${note === undefined ? '' : ` (${note})`}: a website could notice this.`;
  }
  return 'Couldn’t be checked in this browser.';
};

/** A `tip` for a yes/no row: says what each answer means for that row. */
export const yesNo = (yes, no) => value =>
  value === true ? yes : value === false ? no : undefined;

const displayName = (type, code, locale) => {
  try {
    const name = new Intl.DisplayNames([locale], { type }).of(code);
    return name && name !== code ? name : undefined;
  } catch {
    // An unknown code, or no such thing as a display name here.
    return undefined;
  }
};

/** "American English" for "en-US", in the visitor's own language; undefined if not known. */
export const languageName = (tag, locale = window.navigator.language) =>
  displayName('language', tag, locale);

/** "Gregorian Calendar" for "gregory". */
export const calendarName = (id, locale = window.navigator.language) =>
  displayName('calendar', id, locale);

/** How a numbering system writes digits: "1234567890" for "latn". */
export function digitsIn(system) {
  try {
    const format = new Intl.NumberFormat('en', {
      numberingSystem: system,
      useGrouping: false,
    });
    // One it doesn't know is quietly swapped for the usual digits.
    return format.resolvedOptions().numberingSystem === system
      ? format.format(1234567890)
      : undefined;
  } catch {
    return undefined;
  }
}
