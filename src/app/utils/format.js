import { isValidElement } from 'react';

export const NOT_FOUND = 'Not Found';
export const NO_SUPPORT = 'No Support';
export const SUPPORTED = 'Supported';
// What a row says when it needed an answer from Cloudflare and got none.
export const UNREACHABLE = 'Couldn’t reach Cloudflare';

/** "Supported" for a truthy flag, the "No Support" badge for anything else. */
export const formatSupport = flag => (flag ? SUPPORTED : NO_SUPPORT);

/**
 * What a data entry holds, with a function called to get its value. A
 * function that throws counts as having no value (undefined).
 */
export function resolveValue(raw) {
  if (typeof raw !== 'function') return raw;

  try {
    return raw();
  } catch (error) {
    console.error(error);
    return undefined;
  }
}

/**
 * Turns whatever a data entry holds (string, number, boolean, array, object,
 * React element, or a function returning one of those) into something that can
 * be rendered. Anything empty becomes NOT_FOUND.
 */
export function formatValue(raw) {
  const value = resolveValue(raw);

  if (isValidElement(value)) return value;
  if (value === null || value === undefined) return NOT_FOUND;

  switch (typeof value) {
    case 'string':
      return value.replaceAll('"', '').trim() || NOT_FOUND;
    case 'number':
      return Number.isFinite(value) ? String(value) : NOT_FOUND;
    case 'boolean':
      return String(value);
    default:
      if (Array.isArray(value)) {
        return value.length
          ? value
              .map(item =>
                typeof item === 'object' ? JSON.stringify(item) : String(item)
              )
              .join(', ')
          : NOT_FOUND;
      }
      return JSON.stringify(value);
  }
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return NOT_FOUND;

  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let size = bytes;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  const digits = unit === 0 || size >= 10 ? 0 : 1;
  return `${size.toFixed(digits)} ${units[unit]}`;
}

/** Milliseconds, or microseconds below one; "Not Found" for anything that isn't a time. */
export function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms < 0) return NOT_FOUND;
  if (ms < 1) return `${Math.round(ms * 1000)} µs`;
  return `${ms < 10 ? ms.toFixed(1) : Math.round(ms)} ms`;
}

/** `value` followed by `unit` (" ms", "-bit", "×"), or undefined if it isn't a number. */
export const withUnit = (value, unit) =>
  Number.isFinite(value) ? `${value}${unit}` : undefined;

/** A frequency in hertz as Hz or kHz: 44100 is "44.1 kHz", 48000 is "48 kHz". */
export function formatFrequency(hz) {
  if (!Number.isFinite(hz)) return NOT_FOUND;
  if (hz < 1000) return `${hz} Hz`;

  return `${Number((hz / 1000).toFixed(2))} kHz`;
}

/**
 * The flag emoji for a two-letter country code, or '' when there isn't one
 * (not a code, or Cloudflare's "XX" for unknown). A flag is two regional
 * indicator letters side by side; where the system has no flag glyphs, as on
 * Windows, the letters show instead.
 */
export function countryFlag(code) {
  if (!/^[A-Z]{2}$/.test(code) || code === 'XX') return '';

  const FIRST_INDICATOR = 0x1f1e6 - 'A'.charCodeAt(0);
  return String.fromCodePoint(
    ...Array.from(code, letter => FIRST_INDICATOR + letter.charCodeAt(0))
  );
}

// Ultrawide monitors are sold as 21:9 but are really 64:27 and the like, a
// couple of percent off; the listed ratios are all further apart than that.
const TOLERANCE = 0.025;

const COMMON_RATIOS = [
  [16, 9],
  [16, 10],
  [4, 3],
  [3, 2],
  [5, 4],
  [21, 9],
  [32, 9],
  [1, 1],
];

/** "16:9" for a width and height that are (about) a common aspect ratio, else undefined. */
export function aspectRatio(width, height) {
  if (!(width > 0 && height > 0)) return undefined;

  const ratio = width / height;
  const match = COMMON_RATIOS.find(([w, h]) => {
    const common = w / h;
    return Math.abs(ratio - common) / common < TOLERANCE;
  });
  const flipped =
    !match &&
    COMMON_RATIOS.find(([w, h]) => {
      const common = h / w;
      return Math.abs(ratio - common) / common < TOLERANCE;
    });

  if (match) return `${match[0]}:${match[1]}`;
  return flipped ? `${flipped[1]}:${flipped[0]}` : undefined;
}
