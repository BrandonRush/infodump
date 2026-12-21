// A font can't be listed by a web page, but it can be tested for: draw some
// text in it, falling back to a generic family, and see whether the width came
// out different from the generic family alone. An uninstalled font quietly
// becomes the fallback, so only a real one changes the width.
const BASES = ['monospace', 'sans-serif', 'serif'];
const SAMPLE = 'mmmmmmmmmmlliWQ@#0123456789 áéíóü 日本語한국어';

// Names that are always there, so measuring them would prove nothing.
const GENERIC_FAMILIES = new Set([
  'serif',
  'sans-serif',
  'monospace',
  'cursive',
  'fantasy',
  'system-ui',
  'ui-serif',
  'ui-sans-serif',
  'ui-monospace',
  'ui-rounded',
  'emoji',
  'math',
  'fangsong',
]);

const MAX_NAME_LENGTH = 64;

/** What was typed as a font name: one line, single spaces, not absurdly long. */
export function cleanFontName(text) {
  return String(text ?? '')
    .replace(/\p{Cc}/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME_LENGTH);
}

// A name as a CSS string, so one with a quote in it can't end up as something else.
const quote = name => `"${name.replace(/["\\]/g, '\\$&')}"`;

/**
 * A function that says whether a font is installed, using a 2D canvas
 * `context` to measure with, or null if there is no context to measure with.
 */
export function createFontChecker(context) {
  if (!context) return null;

  const measure = font => {
    context.font = `72px ${font}`;
    return context.measureText(SAMPLE).width;
  };
  const baseWidths = BASES.map(base => measure(base));

  return name =>
    BASES.some(
      (base, i) => measure(`${quote(name)}, ${base}`) !== baseWidths[i]
    );
}

/**
 * What to say about a font name someone typed: `{ name, status }`, where
 * `status` is 'empty' (nothing typed), 'generic' (a family every browser has),
 * 'unknown' (no way to measure here), 'installed' or 'missing'.
 */
export function describeFont(text, check) {
  const name = cleanFontName(text);
  if (!name) return { name, status: 'empty' };
  if (GENERIC_FAMILIES.has(name.toLowerCase())) {
    return { name, status: 'generic' };
  }
  if (!check) return { name, status: 'unknown' };
  return { name, status: check(name) ? 'installed' : 'missing' };
}
