import { describeRowValue } from './snapshot';

// A query of one letter would match nearly every value on the page.
const SHORTEST_VALUE_QUERY = 2;

const tokensOf = query => query.toLowerCase().split(/\s+/).filter(Boolean);

/**
 * The names of the rows in `panel` that the query finds, by what the row is
 * called, what else it answers to, or what it says (`readResult` finds the
 * finished value of an async row; see snapshot.js). Every word of the query
 * has to be somewhere in that, in any order: "chrome mac" finds the row that
 * says "Chrome 149 · macOS".
 */
export function matchRows(panel, query, readResult) {
  const tokens = tokensOf(query);
  const found = new Set();
  if (tokens.join('').length < SHORTEST_VALUE_QUERY) return found;

  for (const row of panel.data) {
    if (row.variant === 'header') continue;

    let value;
    try {
      value = describeRowValue(row, readResult);
    } catch {
      value = undefined;
    }
    const haystack = [row.name, ...(row.keywords ?? []), value ?? '']
      .join(' ')
      .toLowerCase();
    if (tokens.every(token => haystack.includes(token))) found.add(row.name);
  }
  return found;
}

/**
 * Looks for `query` in the panels: `fuse` finds the panels it is roughly
 * about (by title, summary, row names and what else they answer to), and
 * `matchRows` the rows that say it. A panel is shown if either finds it.
 * Returns the titles shown, and the panels themselves with `matched` set on
 * the rows that were found (a panel that had none is the same object, so
 * nothing in it is drawn again).
 */
export function searchPanels(panels, fuse, query, readResult) {
  const roughly = new Set(fuse.search(query).map(result => result.item.title));
  const titles = new Set();
  const marked = panels.map(panel => {
    const rows = matchRows(panel, query, readResult);
    if (roughly.has(panel.title) || rows.size > 0) titles.add(panel.title);
    if (rows.size === 0) return panel;

    return {
      ...panel,
      data: panel.data.map(row =>
        rows.has(row.name) ? { ...row, matched: true } : row
      ),
    };
  });
  return { titles, panels: marked };
}

/** The query a link carries (`?q=gpu`), or ''. */
export function queryFromUrl(search) {
  return new URLSearchParams(search).get('q')?.trim() ?? '';
}

/** `href` with its `q` set to the query (or taken off, for none). */
export function urlWithQuery(href, query) {
  const url = new URL(href);
  if (query.trim()) url.searchParams.set('q', query);
  else url.searchParams.delete('q');
  return url.toString();
}
