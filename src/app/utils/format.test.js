import { describe, expect, test, vi } from 'vitest';

import {
  aspectRatio,
  countryFlag,
  formatBytes,
  formatDuration,
  formatFrequency,
  formatSupport,
  formatValue,
  NO_SUPPORT,
  NOT_FOUND,
  resolveValue,
  withUnit,
} from './format';

describe('formatValue', () => {
  test('passes through plain values', () => {
    expect(formatValue('hello')).toBe('hello');
    expect(formatValue(42)).toBe('42');
    expect(formatValue(true)).toBe('true');
  });

  test('keeps zero and false, which are real values', () => {
    expect(formatValue(0)).toBe('0');
    expect(formatValue(false)).toBe('false');
  });

  test('treats empty values as not found', () => {
    expect(formatValue(undefined)).toBe(NOT_FOUND);
    expect(formatValue(null)).toBe(NOT_FOUND);
    expect(formatValue('   ')).toBe(NOT_FOUND);
    expect(formatValue([])).toBe(NOT_FOUND);
    expect(formatValue(NaN)).toBe(NOT_FOUND);
  });

  test('strips double quotes from strings', () => {
    expect(formatValue('"quoted"')).toBe('quoted');
  });

  test('joins arrays and stringifies objects', () => {
    expect(formatValue(['en-US', 'en'])).toBe('en-US, en');
    expect(formatValue({ a: 1 })).toBe('{"a":1}');
  });

  test('calls functions, and survives ones that throw', () => {
    expect(formatValue(() => 'computed')).toBe('computed');
    expect(
      formatValue(() => {
        throw new Error('nope');
      })
    ).toBe(NOT_FOUND);
  });
});

describe('formatBytes', () => {
  test('uses binary units', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(5 * 1024 ** 3)).toBe('5.0 GB');
    expect(formatBytes(300 * 1024 ** 3)).toBe('300 GB');
  });
});

describe('formatSupport', () => {
  test('turns a flag into Supported or the No Support badge', () => {
    expect(formatSupport(true)).toBe('Supported');
    expect(formatSupport({})).toBe('Supported');
    expect(formatSupport(false)).toBe(NO_SUPPORT);
    expect(formatSupport(undefined)).toBe(NO_SUPPORT);
  });
});

describe('formatDuration', () => {
  test('uses microseconds under a millisecond', () => {
    expect(formatDuration(0.1)).toBe('100 µs');
  });

  test('keeps a decimal under ten milliseconds, then rounds', () => {
    expect(formatDuration(4.26)).toBe('4.3 ms');
    expect(formatDuration(123.6)).toBe('124 ms');
    expect(formatDuration(0)).toBe('0 µs');
  });

  test('is Not Found for anything that is not a time', () => {
    expect(formatDuration(NaN)).toBe(NOT_FOUND);
    expect(formatDuration(-1)).toBe(NOT_FOUND);
    expect(formatDuration(undefined)).toBe(NOT_FOUND);
  });
});

describe('resolveValue', () => {
  test('calls a function and passes anything else through', () => {
    expect(resolveValue(() => 'a')).toBe('a');
    expect(resolveValue('b')).toBe('b');
    expect(resolveValue(0)).toBe(0);
    expect(resolveValue(undefined)).toBeUndefined();
  });

  test('treats a function that throws as having no value', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(
      resolveValue(() => {
        throw new Error('blocked');
      })
    ).toBeUndefined();
    error.mockRestore();
  });
});

describe('withUnit', () => {
  test('puts the unit after a number', () => {
    expect(withUnit(100, ' ms')).toBe('100 ms');
    expect(withUnit(1.65, ' Mbps')).toBe('1.65 Mbps');
    expect(withUnit(30, '-bit')).toBe('30-bit');
    expect(withUnit(1.25, '×')).toBe('1.25×');
    expect(withUnit(0, ' GB')).toBe('0 GB');
  });

  test('is undefined for anything that is not a number', () => {
    expect(withUnit(undefined, ' ms')).toBeUndefined();
    expect(withUnit(null, ' ms')).toBeUndefined();
    expect(withUnit(NaN, ' ms')).toBeUndefined();
    expect(withUnit('4', ' ms')).toBeUndefined();
  });
});

describe('formatFrequency', () => {
  test('says kHz from a thousand up, with no needless digits', () => {
    expect(formatFrequency(44100)).toBe('44.1 kHz');
    expect(formatFrequency(22050)).toBe('22.05 kHz');
    expect(formatFrequency(48000)).toBe('48 kHz');
    expect(formatFrequency(96000)).toBe('96 kHz');
    expect(formatFrequency(1000)).toBe('1 kHz');
  });

  test('says Hz below that, and Not Found for a non-number', () => {
    expect(formatFrequency(440)).toBe('440 Hz');
    expect(formatFrequency(NaN)).toBe(NOT_FOUND);
    expect(formatFrequency(undefined)).toBe(NOT_FOUND);
  });
});

describe('countryFlag', () => {
  test('turns a two-letter code into the flag emoji', () => {
    expect(countryFlag('US')).toBe('🇺🇸');
    expect(countryFlag('NZ')).toBe('🇳🇿');
    expect(countryFlag('JP')).toBe('🇯🇵');
  });

  test('gives nothing for what is not a country', () => {
    expect(countryFlag('XX')).toBe(''); // Cloudflare's "unknown"
    expect(countryFlag('T1')).toBe(''); // Cloudflare's "Tor"
    expect(countryFlag('us')).toBe('');
    expect(countryFlag('USA')).toBe('');
    expect(countryFlag('')).toBe('');
    expect(countryFlag(undefined)).toBe('');
  });
});

describe('aspectRatio', () => {
  test('names the common ratios', () => {
    expect(aspectRatio(3840, 2160)).toBe('16:9');
    expect(aspectRatio(1920, 1200)).toBe('16:10');
    expect(aspectRatio(1024, 768)).toBe('4:3');
    expect(aspectRatio(2560, 1080)).toBe('21:9'); // really 64:27
    expect(aspectRatio(3440, 1440)).toBe('21:9');
    expect(aspectRatio(5120, 1440)).toBe('32:9');
    expect(aspectRatio(1000, 1000)).toBe('1:1');
  });

  test('turns round for a portrait screen', () => {
    expect(aspectRatio(1080, 1920)).toBe('9:16');
  });

  test('allows a little give, but not a lot', () => {
    expect(aspectRatio(1366, 768)).toBe('16:9'); // really 1.7786
    expect(aspectRatio(1500, 1000)).toBe('3:2');
    expect(aspectRatio(1000, 700)).toBeUndefined();
  });

  test('is undefined without a real size', () => {
    expect(aspectRatio(0, 0)).toBeUndefined();
    expect(aspectRatio(undefined, 100)).toBeUndefined();
  });
});
