import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NO_SUPPORT } from '../utils/format';

// The canvas is how fonts are found: text drawn in an installed font comes out
// a different width than in the generic family it would otherwise fall back to.
const stubCanvas = installed => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => ({
      font: '',
      measureText() {
        const named = /"([^"]+)"/.exec(this.font)?.[1];
        // Generic families differ from each other; an installed font differs
        // from whichever one it is being measured against.
        const base = ['monospace', 'sans-serif', 'serif'].findIndex(generic =>
          this.font.endsWith(generic)
        );
        return { width: installed.includes(named) ? 1000 + base : 100 + base };
      },
    })
  );
};

// The result is remembered for the life of the page, so each test needs a
// fresh copy of the module.
const installedRow = async () => {
  vi.resetModules();
  const { default: panel } = await import('./fonts.jsx');
  return panel.data.find(row => row.name === 'Installed');
};

describe('fonts', () => {
  beforeEach(() => stubCanvas(['Georgia', 'Helvetica']));
  afterEach(() => vi.restoreAllMocks());

  it('finds the candidates that change the width of the text', async () => {
    const row = await installedRow();
    expect(row.value()).toEqual(['Georgia', 'Helvetica']);
  });

  it('counts them, out of the ones that were looked for, as a bar', async () => {
    vi.resetModules();
    const { default: panel } = await import('./fonts.jsx');
    const found = panel.data.find(row => row.name === 'Fonts Found');
    const { fraction, text } = found.value();

    expect(found.display).toBe('meter');
    expect(text).toMatch(/^2 of \d{3}$/);
    expect(fraction).toBeCloseTo(2 / Number(text.split(' of ')[1]));
    // (What it used to be two rows for is still found by the old name.)
    expect(found.keywords).toContain('Fonts Checked');
  });

  it('is a list of tags, each drawn in its own typeface', async () => {
    const row = await installedRow();
    expect(row.display).toBe('tags');
    expect(row.font).toBe(true);
  });

  it('says it cannot tell when there is no canvas to measure with', async () => {
    vi.restoreAllMocks();
    const row = await installedRow(); // the test setup has no canvas context
    expect(row.value()).toBe(NO_SUPPORT);
  });
});
