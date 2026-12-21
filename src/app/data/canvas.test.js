import { afterEach, describe, expect, it, vi } from 'vitest';

import { hash128 } from '../utils/hash';

afterEach(() => vi.restoreAllMocks());

// The drawing is remembered for the life of the page, so each test needs a
// fresh copy of the module.
const fingerprintRow = async dataUrl => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    function getContext() {
      return {
        canvas: this,
        fillRect() {},
        fillText() {},
      };
    }
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(dataUrl);

  vi.resetModules();
  const { default: panel } = await import('./canvas.jsx');
  return panel.data.find(row => row.name === 'Fingerprint');
};

describe('the canvas fingerprint', () => {
  it('is a short ID for the drawing, not the drawing itself', async () => {
    const row = await fingerprintRow('data:image/png;base64,AAAA');

    expect(row.display).toBe('hash');
    expect(row.value()).toEqual({
      hash: hash128('data:image/png;base64,AAAA'),
    });
  });

  it('changes when the drawing does', async () => {
    const first = (await fingerprintRow('data:image/png;base64,AAAA')).value();
    const second = (await fingerprintRow('data:image/png;base64,AAAB')).value();

    expect(first.hash).not.toBe(second.hash);
  });

  it('has nothing to say where there is no canvas', async () => {
    vi.resetModules();
    const { default: panel } = await import('./canvas.jsx');
    const row = panel.data.find(item => item.name === 'Fingerprint');

    expect(row.value()).toBeUndefined();
  });
});
