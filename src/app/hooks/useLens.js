import { useSyncExternalStore } from 'react';

// The "tracking lens": a mode that marks each row with how much it helps a
// site recognise you (see data/risk.js). It is off to begin with, and the
// choice is kept for next time.
const STORAGE_KEY = 'infodump.lens';

const listeners = new Set();

function remembered() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

let on = remembered();

/** Turns the lens on or off. */
export function setLens(next) {
  if (next === on) return;
  on = next;

  try {
    if (next) localStorage.setItem(STORAGE_KEY, 'on');
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Just not remembered for next time.
  }
  listeners.forEach(listener => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether the lens is on. */
export function useLens() {
  return useSyncExternalStore(
    subscribe,
    () => on,
    () => false
  );
}
