import { isValidElement } from 'react';

import { formatValue, resolveValue } from './format';

export const SNAPSHOT_VERSION = 1;

// What a value says, when it is an object a display draws: the text it shows,
// else the hash, else the raw string, else its label (a tag).
const TEXT_KEYS = ['text', 'hash', 'raw', 'label'];

/**
 * A row's value as plain text, the way the page would say it, or undefined for
 * something that can't be written down (an image).
 */
export function describeValue(raw) {
  if (isValidElement(raw)) return undefined;
  if (raw === null || typeof raw !== 'object') return formatValue(raw);

  if (Array.isArray(raw)) {
    const parts = raw
      .map(describeValue)
      .filter(part => part !== undefined && part !== '');
    return parts.length ? parts.join(', ') : formatValue(undefined);
  }

  for (const key of TEXT_KEYS) {
    if (typeof raw[key] === 'string') return formatValue(raw[key]);
  }
  try {
    return JSON.stringify(raw);
  } catch {
    return undefined;
  }
}

const isAsync = row => row.variant === 'auto' || row.variant === 'fetch';

/**
 * What a row says right now, as text, or undefined when it has nothing to
 * say yet: a heading, or an async row that hasn't been read (a "Reveal"
 * nobody pressed). A row's `describe` turns an object value into the text to
 * keep. `readResult(fn)` looks up an async row's finished result, as
 * `{ value }`, or undefined. (Search reads rows this way too, so that what it
 * finds is what the page says.)
 */
export function describeRowValue(row, readResult) {
  if (row.variant === 'header') return undefined;

  let raw;
  if (isAsync(row)) {
    const result = readResult(row.value);
    if (!result) return undefined;
    raw = result.value;
  } else {
    raw = resolveValue(row.value);
  }

  // A promise from a row that isn't marked async has no answer yet.
  if (typeof raw?.then === 'function') return undefined;

  // A row can say how its value reads as text (when the value is an object
  // with more in it than anyone would want to compare).
  if (
    typeof row.describe === 'function' &&
    raw !== null &&
    typeof raw === 'object'
  ) {
    try {
      return row.describe(raw);
    } catch {
      // Fall back to the usual way.
    }
  }
  return describeValue(raw);
}

// A row that opts out with `snapshot: false` differs every time it is read,
// or is a control.
const describeRow = (row, readResult) =>
  row.snapshot === false ? undefined : describeRowValue(row, readResult);

/**
 * Everything the page says right now, as `{ app, version, takenAt, rows }`
 * with `rows` keyed by panel title, then row name. Panels can opt out with
 * `snapshot: false`.
 */
export function takeSnapshot(panels, readResult, takenAt = new Date()) {
  const rows = {};

  for (const panel of panels) {
    if (panel.snapshot === false) continue;

    const read = {};
    for (const row of panel.data) {
      const text = describeRow(row, readResult);
      if (text !== undefined) read[row.name] = text;
    }
    if (Object.keys(read).length > 0) rows[panel.title] = read;
  }

  return {
    app: 'infodump',
    version: SNAPSHOT_VERSION,
    takenAt: takenAt.toISOString(),
    rows,
  };
}

const isObject = value =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * Reads a snapshot back from text, or throws an Error whose message can be
 * shown as it is. Only what a snapshot holds is kept (strings, by panel and
 * row), whatever else the file says.
 */
export function parseSnapshot(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file isn’t JSON.');
  }

  if (!isObject(data) || data.app !== 'infodump' || !isObject(data.rows)) {
    throw new Error('That isn’t an infodump snapshot.');
  }
  if (data.version !== SNAPSHOT_VERSION) {
    throw new Error('That snapshot was saved by a different version.');
  }

  // (fromEntries, not assignment, so a panel called "__proto__" is only a name.)
  const rows = Object.fromEntries(
    Object.entries(data.rows)
      .filter(([, panelRows]) => isObject(panelRows))
      .map(([panel, panelRows]) => [
        panel,
        Object.fromEntries(
          Object.entries(panelRows).filter(
            ([, value]) => typeof value === 'string'
          )
        ),
      ])
  );

  return {
    app: 'infodump',
    version: SNAPSHOT_VERSION,
    takenAt: typeof data.takenAt === 'string' ? data.takenAt : undefined,
    rows,
  };
}

const lookup = (snapshot, panel, name) =>
  Object.hasOwn(snapshot.rows, panel) &&
  Object.hasOwn(snapshot.rows[panel], name)
    ? snapshot.rows[panel][name]
    : undefined;

/**
 * The rows that say something different in two snapshots, as
 * `{ changed: [{ panel, name, saved, current }], same }`. A row only one of
 * them has counts as different (the other side is undefined). They come in the
 * order of `current`, then whatever only `saved` has.
 */
export function compareSnapshots(saved, current) {
  const changed = [];
  let same = 0;
  const seen = new Set();

  const visit = (panel, name) => {
    const key = JSON.stringify([panel, name]);
    if (seen.has(key)) return;
    seen.add(key);

    const before = lookup(saved, panel, name);
    const after = lookup(current, panel, name);
    if (before === after) same += 1;
    else changed.push({ panel, name, saved: before, current: after });
  };

  for (const snapshot of [current, saved]) {
    for (const [panel, panelRows] of Object.entries(snapshot.rows)) {
      for (const name of Object.keys(panelRows)) visit(panel, name);
    }
  }

  return { changed, same };
}

const pad = number => String(number).padStart(2, '0');

/** A name for a snapshot file, such as "infodump-2026-12-21-1405.json". */
export function snapshotFilename(date = new Date()) {
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `infodump-${day}-${pad(date.getHours())}${pad(date.getMinutes())}.json`;
}
