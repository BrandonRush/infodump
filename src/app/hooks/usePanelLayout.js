import { useCallback, useMemo, useState } from 'react';

import { distribute, panelWeight } from '../utils/columns';
import { reconcile } from '../utils/layout';

const STORAGE_KEY = 'infodump.layout';

// What's saved is { [columnCount]: string[][] }, because a three-column
// arrangement means nothing on a phone. Anything unreadable counts as "no
// saved layout"; storage can be missing, full or blocked.
function readSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved && typeof saved === 'object' && !Array.isArray(saved)
      ? saved
      : {};
  } catch {
    return {};
  }
}

function writeSaved(saved) {
  try {
    if (Object.keys(saved).length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // The layout just won't survive a reload.
  }
}

/**
 * Which panel goes in which column, remembered between visits.
 *
 * Returns `columns` (arrays of panel titles), `save` to keep a new
 * arrangement for the current column count, `reset` to forget every saved
 * arrangement, and `customized` for whether there is one to forget.
 */
export function usePanelLayout(panels, columnCount) {
  const [saved, setSaved] = useState(readSaved);

  const columns = useMemo(() => {
    const weights = new Map(panels.map(p => [p.title, panelWeight(p)]));
    const fallback = distribute(panels, columnCount, panelWeight).map(column =>
      column.map(panel => panel.title)
    );
    return reconcile(saved[columnCount], fallback, id => weights.get(id));
  }, [panels, columnCount, saved]);

  const save = useCallback(
    next => {
      const merged = { ...saved, [columnCount]: next };
      setSaved(merged);
      writeSaved(merged);
    },
    [saved, columnCount]
  );

  const reset = useCallback(() => {
    setSaved({});
    writeSaved({});
  }, []);

  return {
    columns,
    save,
    reset,
    customized: Object.keys(saved).length > 0,
  };
}
