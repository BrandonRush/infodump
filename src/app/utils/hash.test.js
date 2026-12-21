import { describe, expect, it } from 'vitest';

import { hash128, IDENTICON_SIZE, identicon } from './hash';

describe('hash128', () => {
  it('is 32 hex digits', () => {
    expect(hash128('hello')).toMatch(/^[0-9a-f]{32}$/);
    expect(hash128('')).toMatch(/^[0-9a-f]{32}$/);
  });

  it('is the same for the same text, and different when one character is', () => {
    expect(hash128('canvas')).toBe(hash128('canvas'));
    expect(hash128('canvas')).not.toBe(hash128('canvaS'));
    expect(hash128('a')).not.toBe(hash128('b'));
  });

  it('copes with long text and non-text', () => {
    expect(hash128('x'.repeat(100000))).toMatch(/^[0-9a-f]{32}$/);
    expect(hash128(undefined)).toBe(hash128('undefined'));
  });
});

describe('identicon', () => {
  const hash = hash128('a canvas');

  it('is a square, mirrored left to right', () => {
    const { cells } = identicon(hash);
    expect(cells).toHaveLength(IDENTICON_SIZE);
    for (const row of cells) {
      expect(row).toHaveLength(IDENTICON_SIZE);
      expect(row).toEqual(row.toReversed());
    }
  });

  it('is the same for the same hash, and differs for another', () => {
    expect(identicon(hash)).toEqual(identicon(hash));
    expect(identicon(hash).cells).not.toEqual(
      identicon(hash128('another canvas')).cells
    );
  });

  it('has a colour on the wheel', () => {
    const { hue } = identicon(hash);
    expect(hue).toBeGreaterThanOrEqual(0);
    expect(hue).toBeLessThan(360);
  });

  it('draws something even for nothing', () => {
    expect(identicon('').cells).toHaveLength(IDENTICON_SIZE);
    expect(identicon('zz').hue).toBe(0);
  });
});
