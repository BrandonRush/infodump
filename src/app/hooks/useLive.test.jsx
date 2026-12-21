import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useLiveCount } from './useLive';

// A subscription like the ones in data/live.js, which a test can set off.
const source = () => {
  const listeners = new Set();
  return {
    live: [
      notify => {
        listeners.add(notify);
        return () => listeners.delete(notify);
      },
    ],
    fire: () => listeners.forEach(notify => notify()),
    listening: () => listeners.size,
  };
};

describe('useLiveCount', () => {
  it('goes up each time what it listens to speaks', () => {
    const changes = source();
    const { result } = renderHook(() => useLiveCount(changes.live));
    const start = result.current;

    act(() => changes.fire());
    expect(result.current).toBe(start + 1);
    act(() => changes.fire());
    expect(result.current).toBe(start + 2);
  });

  it('has nothing to listen to for a row that is not live', () => {
    expect(renderHook(() => useLiveCount(undefined)).result.current).toBe(0);
    expect(renderHook(() => useLiveCount([])).result.current).toBe(0);
  });

  it('stops listening when the row goes away', () => {
    const changes = source();
    const { unmount } = renderHook(() => useLiveCount(changes.live));
    expect(changes.listening()).toBe(1);

    unmount();
    expect(changes.listening()).toBe(0);
  });
});
