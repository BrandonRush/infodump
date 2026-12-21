import { useState } from 'react';

/**
 * A class name for a row to wear for a moment when what it shows changes.
 * `key` stands for what is shown (see utils/changeKey.js); `null` means there
 * isn't anything yet, so the first thing to arrive isn't a change.
 *
 * Two identical animations take turns, because the only way to start a CSS
 * animation again is to switch to a different one.
 */
export function useChangeFlash(key) {
  const [seen, setSeen] = useState(key);
  const [changes, setChanges] = useState(0);

  // Done while rendering, so the row never shows the new value without it.
  if (key !== seen) {
    setSeen(key);
    if (seen !== null && key !== null) setChanges(count => count + 1);
  }

  if (changes === 0) return undefined;
  return changes % 2 === 1 ? 'changed-a' : 'changed-b';
}
