import { describe, expect, it, vi } from 'vitest';

import {
  clearSamples,
  getSamples,
  MAX_SAMPLES,
  pushSample,
  sparklinePoints,
  subscribeSamples,
} from './history';

describe('the readings a row keeps', () => {
  it('keeps them oldest first, and only numbers', () => {
    const spec = {};
    pushSample(spec, 1);
    pushSample(spec, undefined);
    pushSample(spec, 'x');
    pushSample(spec, NaN);
    pushSample(spec, 3);

    expect(getSamples(spec)).toEqual([1, 3]);
  });

  it('keeps about a minute of them, dropping the oldest', () => {
    const spec = {};
    for (let i = 0; i < MAX_SAMPLES + 5; i += 1) pushSample(spec, i);

    const samples = getSamples(spec);
    expect(samples).toHaveLength(MAX_SAMPLES);
    expect(samples[0]).toBe(5);
    expect(samples.at(-1)).toBe(MAX_SAMPLES + 4);
  });

  it('keeps each row’s own', () => {
    const a = {};
    const b = {};
    pushSample(a, 1);
    expect(getSamples(b)).toEqual([]);
  });

  it('hands out the same array until another reading arrives', () => {
    // (What a store read by a component has to do, or it never settles.)
    const spec = {};
    pushSample(spec, 1);
    expect(getSamples(spec)).toBe(getSamples(spec));
    const before = getSamples(spec);
    pushSample(spec, 2);
    expect(getSamples(spec)).not.toBe(before);
  });

  it('tells whoever is listening, until they stop', () => {
    const spec = {};
    const listener = vi.fn();
    const stop = subscribeSamples(spec, listener);

    pushSample(spec, 1);
    expect(listener).toHaveBeenCalledTimes(1);
    pushSample(spec, undefined); // nothing was kept
    expect(listener).toHaveBeenCalledTimes(1);

    stop();
    pushSample(spec, 2);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('can be cleared', () => {
    const spec = {};
    pushSample(spec, 1);
    clearSamples(spec);
    expect(getSamples(spec)).toEqual([]);
  });
});

describe('sparklinePoints', () => {
  it('draws nothing until there are two readings to join', () => {
    expect(sparklinePoints([], 100, 20)).toBe('');
    expect(sparklinePoints([5], 100, 20)).toBe('');
  });

  it('puts the lowest at the bottom and the highest at the top, from edge to edge', () => {
    expect(sparklinePoints([0, 10, 5], 100, 20)).toBe('0,20 50,0 100,10');
  });

  it('draws a flat line through the middle when nothing has moved', () => {
    expect(sparklinePoints([7, 7, 7], 100, 20)).toBe('0,10 50,10 100,10');
  });
});
