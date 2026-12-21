import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { setLens, useLens } from './useLens';

describe('the tracking lens', () => {
  it('is off to begin with', () => {
    expect(renderHook(() => useLens()).result.current).toBe(false);
  });

  it('can be turned on and off, and keeps the choice for next time', () => {
    const { result } = renderHook(() => useLens());

    act(() => setLens(true));
    expect(result.current).toBe(true);
    expect(localStorage.getItem('infodump.lens')).toBe('on');

    act(() => setLens(false));
    expect(result.current).toBe(false);
    expect(localStorage.getItem('infodump.lens')).toBeNull();
  });

  it('tells everything that is watching it', () => {
    const first = renderHook(() => useLens());
    const second = renderHook(() => useLens());

    act(() => setLens(true));
    expect(first.result.current).toBe(true);
    expect(second.result.current).toBe(true);
  });
});
