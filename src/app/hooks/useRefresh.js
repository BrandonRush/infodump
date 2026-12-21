import { useSyncExternalStore } from 'react';

import { forgetReadings } from '../data/client';

// Refreshing is "everything re-reads itself": a counter that components
// watch (see useRefreshCount), plus a tally of the re-reads still running.
let count = 0;
let reading = 0;
const listeners = new Set();

const emit = () => listeners.forEach(listener => listener());

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Asks every reading on the page to be taken again. */
export function refreshReadings() {
  forgetReadings();
  count += 1;
  emit();
}

/**
 * A number that changes each time the readings are refreshed, for components
 * that need to read their values again. Calling it is what subscribes them.
 */
export function useRefreshCount() {
  return useSyncExternalStore(
    subscribe,
    () => count,
    () => 0
  );
}

/** Notes that a re-read has started; call what it returns once it has finished. */
export function trackReading() {
  let finished = false;
  reading += 1;
  emit();

  return () => {
    if (finished) return;
    finished = true;
    reading -= 1;
    emit();
  };
}

/** Whether any refresh-triggered re-read is still running. */
export function useIsReading() {
  return useSyncExternalStore(
    subscribe,
    () => reading > 0,
    () => false
  );
}
