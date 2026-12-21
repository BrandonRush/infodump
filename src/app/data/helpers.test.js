import { afterEach, describe, expect, test, vi } from 'vitest';

import { NO_SUPPORT } from '../utils/format';
import {
  cssSupports,
  forgetReadings,
  listMedia,
  once,
  onceUntilRefresh,
  pickMedia,
} from './client';
import { flag } from './flags';

// Pretend the browser matches exactly these media queries.
const matchOnly = (...queries) =>
  vi.stubGlobal('matchMedia', query => ({ matches: queries.includes(query) }));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('pickMedia', () => {
  test('returns the first value the feature currently has', () => {
    matchOnly('(prefers-contrast: more)');
    expect(
      pickMedia('prefers-contrast', ['less', 'more', 'no-preference'])
    ).toBe('more');
  });

  test('is undefined when nothing matches, as for an unknown feature', () => {
    matchOnly();
    expect(pickMedia('prefers-reduced-data', ['reduce', 'no-preference'])).toBe(
      undefined
    );
  });

  test('is undefined where matchMedia does not exist', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(pickMedia('pointer', ['fine', 'coarse'])).toBe(undefined);
  });
});

describe('listMedia', () => {
  test('returns every value that matches (a phone can have both pointers)', () => {
    matchOnly('(any-pointer: fine)', '(any-pointer: coarse)');
    expect(listMedia('any-pointer', ['fine', 'coarse'])).toEqual([
      'fine',
      'coarse',
    ]);
  });

  test('is undefined when none match', () => {
    matchOnly();
    expect(listMedia('any-pointer', ['fine', 'coarse'])).toBe(undefined);
  });
});

describe('cssSupports', () => {
  test('passes the question to CSS.supports', () => {
    vi.stubGlobal('CSS', { supports: (property, value) => value === 'yes' });
    expect(cssSupports('display', 'yes')).toBe(true);
    expect(cssSupports('display', 'no')).toBe(false);
  });

  test('is false where CSS.supports does not exist', () => {
    vi.stubGlobal('CSS', undefined);
    expect(cssSupports('display', 'grid')).toBe(false);
  });
});

describe('flag', () => {
  test('is Supported when the test passes, the badge when it does not', () => {
    expect(flag('A', () => true).value()).toBe('Supported');
    expect(flag('B', () => false).value()).toBe(NO_SUPPORT);
  });

  test('treats a test that throws as unsupported', () => {
    const row = flag('C', () => {
      throw new Error('blocked');
    });
    expect(row.name).toBe('C');
    expect(row.value()).toBe(NO_SUPPORT);
  });
});

describe('onceUntilRefresh', () => {
  test('reads once, then again after the readings are forgotten', () => {
    let count = 0;
    const read = onceUntilRefresh(() => (count += 1));

    expect(read()).toBe(1);
    expect(read()).toBe(1);

    forgetReadings();
    expect(read()).toBe(2);
    expect(read()).toBe(2);
  });

  test('once() is not affected, for what cannot change', () => {
    let count = 0;
    const read = once(() => (count += 1));

    expect(read()).toBe(1);
    forgetReadings();
    expect(read()).toBe(1);
  });
});
