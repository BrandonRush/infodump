import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useChangeFlash } from './useChangeFlash';

const flashes = keys => {
  const { result, rerender } = renderHook(({ key }) => useChangeFlash(key), {
    initialProps: { key: keys[0] },
  });
  return [
    result.current,
    ...keys.slice(1).map(key => {
      rerender({ key });
      return result.current;
    }),
  ];
};

describe('useChangeFlash', () => {
  it('has nothing to say until something changes', () => {
    expect(flashes(['a', 'a', 'a'])).toEqual([undefined, undefined, undefined]);
  });

  it('takes turns between two names so the animation starts again', () => {
    expect(flashes(['a', 'b', 'c', 'd'])).toEqual([
      undefined,
      'changed-a',
      'changed-b',
      'changed-a',
    ]);
  });

  it('keeps the name while nothing else changes', () => {
    expect(flashes(['a', 'b', 'b', 'b'])).toEqual([
      undefined,
      'changed-a',
      'changed-a',
      'changed-a',
    ]);
  });

  it('does not count the first thing to arrive as a change', () => {
    expect(flashes([null, null, 'Supported', 'Supported'])).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('does not count losing the value as a change either', () => {
    expect(flashes(['a', null])).toEqual([undefined, undefined]);
  });
});
