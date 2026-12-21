import { useCallback, useEffect, useRef, useState } from 'react';

import { useLiveCount } from './useLive';
import { trackReading, useRefreshCount } from './useRefresh';

// Results by function. A panel remounts when it is dragged to another column,
// and a revealed fingerprint or an IP lookup shouldn't be lost (or repeated)
// because of that.
let results = new WeakMap();

// Something that wants to know when a result has arrived (a search that is
// looking through them) can ask; `version` is how it tells.
let version = 0;
const listeners = new Set();

/** Calls `listener` whenever a result is kept or dropped; returns what stops it. */
export function subscribeResults(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** A number that changes whenever a result does. */
export const getResultsVersion = () => version;

function announce() {
  version += 1;
  listeners.forEach(listener => listener());
}

/**
 * The finished result of a function that has run, as `{ value }`, or undefined
 * if it hasn't (or failed). A snapshot of the page reads what is already known
 * with this rather than running anything.
 */
export function getAsyncResult(fn) {
  return fn && results.has(fn) ? { value: results.get(fn) } : undefined;
}

/** Forgets every remembered result. Only useful to tests. */
export function resetAsyncResults() {
  results = new WeakMap();
  announce();
}

/**
 * Runs an async (or sync) function, tracking its status.
 *
 * `status` is 'idle' until the function is started, 'loading' while it runs,
 * and 'done' once it settles (a rejection is logged and leaves `value`
 * undefined). With `auto` the function starts on mount; otherwise call the
 * returned `run`. `reread` runs it again without going back to 'loading', for
 * a value that is already showing. Passing no function leaves the hook idle.
 * A function that has already succeeded is not run again on mount; its result
 * is reused.
 *
 * When the readings are refreshed, a function that has been started runs
 * again, quietly: the old value stays up until the new one arrives. One that
 * never was (a "Reveal" nobody pressed) stays idle. The same goes when
 * something in `live` (see data/live.js) says the value has changed.
 */
export function useAsync(fn, { auto = true, live } = {}) {
  const [state, setState] = useState(() => {
    if (fn && results.has(fn)) {
      return { status: 'done', value: results.get(fn) };
    }
    return { status: fn && auto ? 'loading' : 'idle', value: undefined };
  });
  const mounted = useRef(false);
  // Only the newest run gets to set the result, so a slow earlier one can't
  // overwrite a later one.
  const latestRun = useRef(0);
  const refreshCount = useRefreshCount();
  const seenRefresh = useRef(refreshCount);
  const liveCount = useLiveCount(live);
  const seenLive = useRef(liveCount);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const execute = useCallback(async () => {
    if (!fn) return;

    latestRun.current += 1;
    const thisRun = latestRun.current;
    let value;
    try {
      value = await fn();
      results.set(fn, value);
      announce();
    } catch (error) {
      console.error(error);
      results.delete(fn);
      announce();
    }
    if (mounted.current && thisRun === latestRun.current) {
      setState({ status: 'done', value });
    }
  }, [fn]);

  const run = useCallback(() => {
    if (!fn) return undefined;
    setState({ status: 'loading', value: undefined });
    return execute();
  }, [fn, execute]);

  // On mount the state is already 'loading' (or 'done', from an earlier
  // mount), so only the result needs setting.
  useEffect(() => {
    if (auto && fn && !results.has(fn)) execute();
  }, [auto, fn, execute]);

  useEffect(() => {
    if (seenRefresh.current === refreshCount) return;
    seenRefresh.current = refreshCount;
    if (!fn || state.status === 'idle') return;

    const finished = trackReading();
    execute().finally(finished);
  }, [refreshCount, fn, execute, state.status]);

  // The same, for a change the browser told us about. This isn't a refresh, so
  // it doesn't set the refresh button spinning.
  useEffect(() => {
    if (seenLive.current === liveCount) return;
    seenLive.current = liveCount;
    if (!fn || state.status === 'idle') return;

    execute();
  }, [liveCount, fn, execute, state.status]);

  const reread = useCallback(() => execute(), [execute]);

  return [state, run, reread];
}
