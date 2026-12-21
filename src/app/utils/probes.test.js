import { describe, expect, it } from 'vitest';

import {
  describeKey,
  describeMediaError,
  describePointer,
  describeWheel,
  isForTest,
  levelOf,
  padSignature,
  readGamepads,
} from './probes';

describe('levelOf', () => {
  it('is nothing for silence', () => {
    expect(levelOf(new Uint8Array(64).fill(128))).toBe(0);
    expect(levelOf(new Uint8Array(0))).toBe(0);
  });

  it('rises with the size of the wave, and stops at 1', () => {
    const wave = amplitude =>
      Uint8Array.from({ length: 64 }, (_, i) =>
        Math.round(128 + (i % 2 ? amplitude : -amplitude))
      );
    const quiet = levelOf(wave(8));
    const loud = levelOf(wave(40));
    expect(quiet).toBeGreaterThan(0);
    expect(loud).toBeGreaterThan(quiet);
    expect(levelOf(wave(127))).toBe(1);
  });
});

describe('describeMediaError', () => {
  it('turns the browser’s errors into something to read', () => {
    expect(describeMediaError({ name: 'NotAllowedError' })).toMatch(/denied/);
    expect(describeMediaError({ name: 'NotFoundError' })).toMatch(/found/);
    expect(describeMediaError({ name: 'NotReadableError' })).toMatch(
      /Something else/
    );
    expect(describeMediaError(new Error('odd'))).toMatch(/couldn’t/);
    expect(describeMediaError(undefined)).toMatch(/couldn’t/);
  });
});

describe('readGamepads', () => {
  const pad = (index, pressed, axes) => ({
    index,
    id: `Pad ${index}`,
    buttons: pressed.map(isDown => ({ pressed: isDown, value: +isDown })),
    axes,
  });

  it('keeps the pads that are plugged in, as plain data', () => {
    const pads = readGamepads(() => [
      null,
      pad(1, [true, false], [0.123456, -1]),
      null,
    ]);

    expect(pads).toEqual([
      {
        index: 1,
        id: 'Pad 1',
        buttons: [
          { pressed: true, value: 1 },
          { pressed: false, value: 0 },
        ],
        axes: [0.12, -1],
      },
    ]);
  });

  it('copes with no API, nothing and a throwing one', () => {
    expect(readGamepads(() => undefined)).toEqual([]);
    expect(readGamepads(() => null)).toEqual([]);
    expect(
      readGamepads(() => {
        throw new Error('blocked');
      })
    ).toEqual([]);
  });

  it('has a signature that changes with a button or a stick, and not otherwise', () => {
    const read = (pressed, axes) =>
      padSignature(readGamepads(() => [pad(0, pressed, axes)]));

    expect(read([false], [0])).toBe(read([false], [0]));
    expect(read([true], [0])).not.toBe(read([false], [0]));
    expect(read([false], [0.5])).not.toBe(read([false], [0]));
  });
});

describe('describeKey', () => {
  const event = (key, code, location = 0) => ({ key, code, location });

  it('says the key, the physical key and the side', () => {
    expect(describeKey(event('Shift', 'ShiftRight', 2))).toEqual({
      key: 'Shift',
      code: 'ShiftRight',
      side: 'Right',
      typed: undefined,
    });
    expect(describeKey(event(' ', 'Space')).key).toBe('Space');
    expect(describeKey(event('7', 'Numpad7', 3)).side).toBe('Numpad');
  });

  it('says what the key types on this layout, only when it differs from what it made', () => {
    const azerty = new Map([['KeyQ', 'a']]);
    expect(describeKey(event('Q', 'KeyQ'), azerty).typed).toBe('a');
    expect(describeKey(event('a', 'KeyQ'), azerty).typed).toBeUndefined();
    expect(describeKey(event('q', 'KeyQ'), undefined).typed).toBeUndefined();
  });
});

describe('isForTest', () => {
  it('leaves Tab, Escape and the browser’s own shortcuts alone', () => {
    expect(isForTest({ key: 'a' })).toBe(true);
    expect(isForTest({ key: ' ' })).toBe(true);
    expect(isForTest({ key: 'Tab' })).toBe(false);
    expect(isForTest({ key: 'Escape' })).toBe(false);
    expect(isForTest({ key: 'r', metaKey: true })).toBe(false);
    expect(isForTest({ key: 'r', ctrlKey: true })).toBe(false);
    expect(isForTest({ key: 'F4', altKey: true })).toBe(false);
  });
});

describe('describePointer', () => {
  it('says which mouse buttons are held', () => {
    expect(describePointer({ pointerType: 'mouse', buttons: 1 })).toBe('Left');
    expect(describePointer({ pointerType: 'mouse', buttons: 2 })).toBe('Right');
    expect(describePointer({ pointerType: 'mouse', buttons: 5 })).toBe(
      'Left + Middle'
    );
    expect(describePointer({ pointerType: 'mouse', buttons: 8 })).toBe('Back');
    expect(describePointer({ pointerType: 'mouse', buttons: 16 })).toBe(
      'Forward'
    );
  });

  it('has nothing to say for a mouse that is only moving, or a finger', () => {
    expect(describePointer({ pointerType: 'mouse', buttons: 0 })).toBe('');
    // A finger’s “button” is only that it is touching.
    expect(describePointer({ pointerType: 'touch', buttons: 1 })).toBe('');
    // A mouse always reports the same pressure.
    expect(
      describePointer({ pointerType: 'mouse', buttons: 1, pressure: 0.5 })
    ).toBe('Left');
  });

  it('says how hard a pen presses and how it is tilted, and that its eraser is in use', () => {
    expect(
      describePointer({
        pointerType: 'pen',
        buttons: 1,
        pressure: 0.456,
        tiltX: 20,
        tiltY: -5,
      })
    ).toBe('Left · Pressure 0.46 · Tilt 20°, -5°');
    expect(describePointer({ pointerType: 'pen', buttons: 32 })).toBe('Eraser');
    expect(describePointer({ pointerType: 'pen', pressure: 0 })).toBe('');
  });
});

describe('describeWheel', () => {
  it('says which way and how many', () => {
    expect(describeWheel({ up: false, count: 3 })).toBe('Wheel down ×3');
    expect(describeWheel({ up: true, count: 1 })).toBe('Wheel up ×1');
  });

  it('says nothing before it has turned', () => {
    expect(describeWheel(undefined)).toBe('');
    expect(describeWheel(null)).toBe('');
  });
});
