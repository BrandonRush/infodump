import { describe, expect, it } from 'vitest';

import {
  columnId,
  findColumn,
  moveItem,
  parseColumnId,
  reconcile,
  sameLayout,
} from './layout';

describe('column ids', () => {
  it('round-trips an index', () => {
    expect(parseColumnId(columnId(2))).toBe(2);
  });

  it('rejects ids that are not columns', () => {
    expect(parseColumnId('Browser')).toBe(-1);
    expect(parseColumnId('column-')).toBe(-1);
    expect(parseColumnId('my-column-1')).toBe(-1);
  });
});

describe('findColumn', () => {
  const columns = [['a', 'b'], ['c'], []];

  it('finds the column holding an id', () => {
    expect(findColumn(columns, 'b')).toBe(0);
    expect(findColumn(columns, 'c')).toBe(1);
  });

  it('returns -1 for an unknown id', () => {
    expect(findColumn(columns, 'z')).toBe(-1);
  });
});

describe('moveItem', () => {
  const columns = [['a', 'b', 'c'], ['d'], []];

  it('moves between columns', () => {
    expect(moveItem(columns, 'b', 1, 0)).toEqual([['a', 'c'], ['b', 'd'], []]);
  });

  it('moves into an empty column', () => {
    expect(moveItem(columns, 'a', 2, 0)).toEqual([['b', 'c'], ['d'], ['a']]);
  });

  it('reorders within a column like an array move', () => {
    expect(moveItem(columns, 'a', 0, 2)).toEqual([['b', 'c', 'a'], ['d'], []]);
    expect(moveItem(columns, 'c', 0, 0)).toEqual([['c', 'a', 'b'], ['d'], []]);
  });

  it('clamps the index to the column', () => {
    expect(moveItem(columns, 'a', 1, 99)).toEqual([['b', 'c'], ['d', 'a'], []]);
    expect(moveItem(columns, 'd', 0, -5)).toEqual([
      ['d', 'a', 'b', 'c'],
      [],
      [],
    ]);
  });

  it('does not change its input', () => {
    moveItem(columns, 'a', 1, 0);
    expect(columns).toEqual([['a', 'b', 'c'], ['d'], []]);
  });
});

describe('sameLayout', () => {
  it('compares columns and order', () => {
    expect(sameLayout([['a'], ['b']], [['a'], ['b']])).toBe(true);
    expect(sameLayout([['a', 'b']], [['b', 'a']])).toBe(false);
    expect(sameLayout([['a'], ['b']], [['a', 'b'], []])).toBe(false);
  });
});

describe('reconcile', () => {
  const fallback = [
    ['a', 'c'],
    ['b', 'd'],
  ];

  it('keeps a valid saved layout', () => {
    const saved = [['d'], ['c', 'b', 'a']];
    expect(reconcile(saved, fallback)).toEqual(saved);
  });

  it('falls back when nothing is saved', () => {
    expect(reconcile(undefined, fallback)).toBe(fallback);
    expect(reconcile(null, fallback)).toBe(fallback);
  });

  it('falls back on the wrong shape', () => {
    expect(reconcile('nope', fallback)).toBe(fallback);
    expect(reconcile([['a', 'b', 'c', 'd']], fallback)).toBe(fallback);
    expect(reconcile([['a', 1], ['b']], fallback)).toBe(fallback);
    expect(reconcile([['a'], 'b'], fallback)).toBe(fallback);
  });

  it('drops panels that no longer exist, and duplicates', () => {
    const saved = [
      ['gone', 'a', 'b'],
      ['b', 'c', 'd'],
    ];
    expect(reconcile(saved, fallback)).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ]);
  });

  it('adds new panels to the lightest column', () => {
    const withNew = [
      ['a', 'c'],
      ['b', 'd', 'e'],
    ];
    // Saved before "e" existed; column 1 has the lighter total weight.
    const saved = [['a', 'b', 'c'], ['d']];
    expect(reconcile(saved, withNew)).toEqual([
      ['a', 'b', 'c'],
      ['d', 'e'],
    ]);
  });

  it('uses the given weights to pick the lightest column', () => {
    const withNew = [
      ['a', 'b'],
      ['c', 'e'],
    ];
    const weights = { a: 1, b: 1, c: 5, e: 1 };
    const saved = [['a', 'b'], ['c']];
    // Column 0 weighs 2 and column 1 weighs 5, so "e" goes to column 0.
    expect(reconcile(saved, withNew, id => weights[id])).toEqual([
      ['a', 'b', 'e'],
      ['c'],
    ]);
  });
});
