import { useSyncExternalStore } from 'react';

// Widest first; anything narrower than the last breakpoint is one column.
const BREAKPOINTS = [
  ['(min-width: 1200px)', 3],
  ['(min-width: 800px)', 2],
];

const canMatch = () => typeof window.matchMedia === 'function';

function subscribe(onChange) {
  if (!canMatch()) return () => {};

  const lists = BREAKPOINTS.map(([query]) => window.matchMedia(query));
  lists.forEach(list => list.addEventListener('change', onChange));
  return () =>
    lists.forEach(list => list.removeEventListener('change', onChange));
}

function getSnapshot() {
  if (!canMatch()) return 1;

  const match = BREAKPOINTS.find(([query]) => window.matchMedia(query).matches);
  return match ? match[1] : 1;
}

/** How many columns of panels fit the current window width. */
export function useColumnCount() {
  return useSyncExternalStore(subscribe, getSnapshot, () => 1);
}
