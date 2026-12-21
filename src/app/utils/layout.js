// Helpers for the draggable panel layout. A layout is an array of columns,
// each an array of panel ids (the panel titles), top to bottom.

const COLUMN_ID = /^column-(\d+)$/;

/** The id a column's drop zone is registered under. */
export const columnId = index => `column-${index}`;

/** The column index for a drop zone id, or -1 if `id` is not a column. */
export function parseColumnId(id) {
  const match = COLUMN_ID.exec(String(id));
  return match ? Number(match[1]) : -1;
}

/** The index of the column that holds `id`, or -1. */
export const findColumn = (columns, id) =>
  columns.findIndex(column => column.includes(id));

/**
 * A copy of `columns` with `id` taken out of wherever it was and put into
 * column `toColumn` at `toIndex` (counted once `id` is out of the way, and
 * clamped to the column).
 */
export function moveItem(columns, id, toColumn, toIndex) {
  const next = columns.map(column => column.filter(item => item !== id));
  const target = next[toColumn];
  const index = Math.max(0, Math.min(toIndex, target.length));

  next[toColumn] = [...target.slice(0, index), id, ...target.slice(index)];
  return next;
}

export const sameLayout = (a, b) =>
  a.length === b.length &&
  a.every(
    (column, i) =>
      column.length === b[i].length &&
      column.every((id, index) => id === b[i][index])
  );

/**
 * Makes a saved layout safe to use with the panels that exist now.
 *
 * Anything that isn't the right shape (or has the wrong number of columns)
 * is ignored in favour of `fallback`. Otherwise panels that no longer exist
 * and duplicates are dropped, and panels the layout has never seen are added
 * to the lightest column (by `weigh`), so a new panel shows up even for
 * people who have already rearranged the page.
 */
export function reconcile(saved, fallback, weigh = () => 1) {
  const ids = fallback.flat();
  const valid =
    Array.isArray(saved) &&
    saved.length === fallback.length &&
    saved.every(
      column =>
        Array.isArray(column) && column.every(id => typeof id === 'string')
    );
  if (!valid) return fallback;

  const known = new Set(ids);
  const seen = new Set();
  const columns = saved.map(column =>
    column.filter(id => {
      if (!known.has(id) || seen.has(id)) return false;
      seen.add(id);
      return true;
    })
  );

  const heights = columns.map(column =>
    column.reduce((total, id) => total + weigh(id), 0)
  );
  for (const id of ids) {
    if (seen.has(id)) continue;

    const lightest = heights.indexOf(Math.min(...heights));
    columns[lightest].push(id);
    heights[lightest] += weigh(id);
  }

  return columns;
}
