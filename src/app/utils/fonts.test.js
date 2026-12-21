import { describe, expect, it, vi } from 'vitest';

import { cleanFontName, createFontChecker, describeFont } from './fonts';

// A canvas that measures text drawn in an installed font differently from the
// generic family it would otherwise fall back to.
const context = installed => ({
  font: '',
  measureText() {
    const named = /^72px "((?:[^"\\]|\\.)*)"/.exec(this.font)?.[1];
    const base = ['monospace', 'sans-serif', 'serif'].findIndex(generic =>
      this.font.endsWith(generic)
    );
    return { width: installed.includes(named) ? 1000 + base : 100 + base };
  },
});

describe('cleanFontName', () => {
  it('tidies what was typed', () => {
    expect(cleanFontName('  Courier   New ')).toBe('Courier New');
    expect(cleanFontName('Line\none\ttwo')).toBe('Line one two');
  });

  it('keeps it to a sensible length, and copes with nothing', () => {
    expect(cleanFontName('x'.repeat(200))).toHaveLength(64);
    expect(cleanFontName(undefined)).toBe('');
    expect(cleanFontName('   ')).toBe('');
  });
});

describe('createFontChecker', () => {
  it('is null without a canvas to measure with', () => {
    expect(createFontChecker(null)).toBeNull();
  });

  it('says yes only to fonts that change the width', () => {
    const check = createFontChecker(context(['Georgia']));
    expect(check('Georgia')).toBe(true);
    expect(check('Nonesuch')).toBe(false);
  });

  it('quotes a name, so a quote or backslash in it stays part of the name', () => {
    const measureText = vi.fn(() => ({ width: 100 }));
    const fake = { font: '', measureText };
    const check = createFontChecker(fake);
    check('A"B\\C');

    expect(measureText).toHaveBeenCalled();
    expect(fake.font).toContain('"A\\"B\\\\C"');
  });
});

describe('describeFont', () => {
  const check = createFontChecker(context(['Georgia']));

  it('says whether an installed font is installed', () => {
    expect(describeFont('Georgia', check)).toEqual({
      name: 'Georgia',
      status: 'installed',
    });
    expect(describeFont(' Nonesuch ', check)).toEqual({
      name: 'Nonesuch',
      status: 'missing',
    });
  });

  it('has nothing to say about nothing', () => {
    expect(describeFont('  ', check).status).toBe('empty');
  });

  it('knows a generic family is always there', () => {
    expect(describeFont('Monospace', check).status).toBe('generic');
    expect(describeFont('sans-serif', null).status).toBe('generic');
  });

  it('says so when there is no way to tell', () => {
    expect(describeFont('Georgia', null).status).toBe('unknown');
  });
});
