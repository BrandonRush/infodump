import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  getAsyncResult,
  getResultsVersion,
  resetAsyncResults,
  subscribeResults,
  useAsync,
} from './useAsync';
import { refreshReadings, useIsReading } from './useRefresh';

const deferred = () => {
  let resolve;
  const promise = new Promise(done => {
    resolve = done;
  });
  return { promise, resolve };
};

describe('useAsync', () => {
  it('runs on mount and keeps its result', async () => {
    const fn = vi.fn(async () => 'value');
    const { result } = renderHook(() => useAsync(fn));

    expect(result.current[0].status).toBe('loading');
    await waitFor(() =>
      expect(result.current[0]).toEqual({ status: 'done', value: 'value' })
    );
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('useAsync when the readings are refreshed', () => {
  it('runs again, keeping the old value up until the new one arrives', async () => {
    const second = deferred();
    const fn = vi
      .fn()
      .mockResolvedValueOnce('first')
      .mockReturnValueOnce(second.promise);
    const { result } = renderHook(() => useAsync(fn));
    await waitFor(() =>
      expect(result.current[0]).toEqual({ status: 'done', value: 'first' })
    );

    act(() => refreshReadings());
    expect(fn).toHaveBeenCalledTimes(2);
    expect(result.current[0]).toEqual({ status: 'done', value: 'first' });

    await act(async () => second.resolve('second'));
    expect(result.current[0]).toEqual({ status: 'done', value: 'second' });
  });

  it('leaves a function nobody has started alone, but re-reads it once it has been', async () => {
    const fn = vi.fn(async () => 'revealed');
    const { result } = renderHook(() => useAsync(fn, { auto: false }));

    act(() => refreshReadings());
    expect(fn).not.toHaveBeenCalled();
    expect(result.current[0].status).toBe('idle');

    await act(async () => result.current[1]());
    expect(fn).toHaveBeenCalledTimes(1);

    act(() => refreshReadings());
    expect(fn).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(result.current[0].status).toBe('done'));
  });

  it('ignores an earlier run that finishes after a later one', async () => {
    const slow = deferred();
    const fast = deferred();
    const fn = vi
      .fn()
      .mockReturnValueOnce(slow.promise)
      .mockReturnValueOnce(fast.promise);
    const { result } = renderHook(() => useAsync(fn));

    act(() => refreshReadings()); // while the first is still running
    await act(async () => fast.resolve('newer'));
    await act(async () => slow.resolve('older'));

    expect(result.current[0]).toEqual({ status: 'done', value: 'newer' });
  });

  it('shows a failed re-read as no value rather than the stale one', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fn = vi
      .fn()
      .mockResolvedValueOnce('first')
      .mockRejectedValueOnce(new Error('offline'));
    const { result } = renderHook(() => useAsync(fn));
    await waitFor(() => expect(result.current[0].value).toBe('first'));

    act(() => refreshReadings());
    await waitFor(() => expect(result.current[0].value).toBeUndefined());
    expect(result.current[0].status).toBe('done');
    error.mockRestore();
  });

  it('reports a re-read while it is running', async () => {
    const second = deferred();
    const fn = vi
      .fn()
      .mockResolvedValueOnce('first')
      .mockReturnValueOnce(second.promise);
    const { result } = renderHook(() => ({
      async: useAsync(fn),
      reading: useIsReading(),
    }));
    await waitFor(() => expect(result.current.async[0].status).toBe('done'));
    expect(result.current.reading).toBe(false);

    act(() => refreshReadings());
    expect(result.current.reading).toBe(true);

    await act(async () => second.resolve('second'));
    expect(result.current.reading).toBe(false);
  });
});

describe('useAsync when something it listens for changes', () => {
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

  it('runs again, keeping the old value up, without counting as a refresh', async () => {
    const second = deferred();
    const fn = vi
      .fn()
      .mockResolvedValueOnce('first')
      .mockReturnValueOnce(second.promise);
    const changes = source();
    const { result } = renderHook(() => ({
      async: useAsync(fn, { live: changes.live }),
      reading: useIsReading(),
    }));
    await waitFor(() =>
      expect(result.current.async[0]).toEqual({
        status: 'done',
        value: 'first',
      })
    );

    act(() => changes.fire());
    expect(fn).toHaveBeenCalledTimes(2);
    expect(result.current.async[0].value).toBe('first');
    // The refresh button spins for a refresh, not for this.
    expect(result.current.reading).toBe(false);

    await act(async () => second.resolve('second'));
    expect(result.current.async[0]).toEqual({
      status: 'done',
      value: 'second',
    });
  });

  it('leaves a function nobody has started alone', async () => {
    const fn = vi.fn(async () => 'revealed');
    const changes = source();
    const { result } = renderHook(() =>
      useAsync(fn, { auto: false, live: changes.live })
    );

    act(() => changes.fire());
    expect(fn).not.toHaveBeenCalled();
    expect(result.current[0].status).toBe('idle');
  });

  it('stops listening when it goes away', async () => {
    const changes = source();
    const { unmount } = renderHook(() =>
      useAsync(async () => 1, { live: changes.live })
    );
    expect(changes.listening()).toBe(1);

    unmount();
    expect(changes.listening()).toBe(0);
  });
});

describe('getAsyncResult', () => {
  it('has the finished result of a function that has run, and nothing for one that has not', async () => {
    const fn = vi.fn(async () => 'value');
    const idle = vi.fn(async () => 'never');
    expect(getAsyncResult(fn)).toBeUndefined();

    const { result } = renderHook(() => ({
      ran: useAsync(fn),
      waiting: useAsync(idle, { auto: false }),
    }));
    await waitFor(() => expect(result.current.ran[0].status).toBe('done'));

    expect(getAsyncResult(fn)).toEqual({ value: 'value' });
    expect(getAsyncResult(idle)).toBeUndefined();
    expect(idle).not.toHaveBeenCalled();
  });

  it('can tell a result that is undefined from no result at all', async () => {
    const fn = vi.fn(async () => undefined);
    const { result } = renderHook(() => useAsync(fn));
    await waitFor(() => expect(result.current[0].status).toBe('done'));

    expect(getAsyncResult(fn)).toEqual({ value: undefined });
  });

  it('has nothing for a function that failed, or for no function', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fn = vi.fn(async () => {
      throw new Error('no');
    });
    const { result } = renderHook(() => useAsync(fn));
    await waitFor(() => expect(result.current[0].status).toBe('done'));

    expect(getAsyncResult(fn)).toBeUndefined();
    expect(getAsyncResult(undefined)).toBeUndefined();
  });
});

describe('useAsync reread', () => {
  it('reads again without going back to loading, and the new value replaces the old', async () => {
    const fn = vi
      .fn()
      .mockResolvedValueOnce('first')
      .mockResolvedValueOnce('second');
    const { result } = renderHook(() => useAsync(fn));
    await waitFor(() => expect(result.current[0].value).toBe('first'));

    await act(async () => {
      await result.current[2]();
    });

    expect(fn).toHaveBeenCalledTimes(2);
    expect(result.current[0]).toEqual({ status: 'done', value: 'second' });
  });

  it('never shows a loading state while it does', async () => {
    const second = deferred();
    const fn = vi
      .fn()
      .mockResolvedValueOnce('first')
      .mockReturnValueOnce(second.promise);
    const { result } = renderHook(() => useAsync(fn));
    await waitFor(() => expect(result.current[0].value).toBe('first'));

    act(() => {
      result.current[2]();
    });
    expect(result.current[0]).toEqual({ status: 'done', value: 'first' });

    await act(async () => second.resolve('second'));
    expect(result.current[0].value).toBe('second');
  });
});

describe('announcing results', () => {
  it('tells a listener when a result arrives, and when they are forgotten', async () => {
    const listener = vi.fn();
    const stop = subscribeResults(listener);
    const before = getResultsVersion();

    const fn = vi.fn(async () => 'value');
    const { result } = renderHook(() => useAsync(fn));
    await waitFor(() => expect(result.current[0].status).toBe('done'));

    expect(listener).toHaveBeenCalled();
    expect(getResultsVersion()).toBeGreaterThan(before);

    const afterResult = getResultsVersion();
    resetAsyncResults();
    expect(getResultsVersion()).toBeGreaterThan(afterResult);

    stop();
    listener.mockClear();
    resetAsyncResults();
    expect(listener).not.toHaveBeenCalled();
  });
});
