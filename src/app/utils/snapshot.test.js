import { createElement } from 'react';
import { describe, expect, it } from 'vitest';

import {
  compareSnapshots,
  describeRowValue,
  describeValue,
  parseSnapshot,
  snapshotFilename,
  takeSnapshot,
} from './snapshot';

describe('describeValue', () => {
  it('says plain values the way the page does', () => {
    expect(describeValue('Hello')).toBe('Hello');
    expect(describeValue(' "quoted" ')).toBe('quoted');
    expect(describeValue(4)).toBe('4');
    expect(describeValue(false)).toBe('false');
    expect(describeValue(undefined)).toBe('Not Found');
    expect(describeValue('')).toBe('Not Found');
  });

  it('lists a list', () => {
    expect(describeValue(['a', 'b'])).toBe('a, b');
    expect(describeValue([])).toBe('Not Found');
  });

  it('uses the text an object says, then its hash, then its raw string', () => {
    expect(describeValue({ fraction: 0.5, text: '50%' })).toBe('50%');
    expect(describeValue({ hash: 'abc123' })).toBe('abc123');
    expect(describeValue({ label: 'Brand major', title: 'full' })).toBe(
      'Brand major'
    );
    expect(describeValue({ name: 'M4', raw: 'ANGLE (Apple M4)' })).toBe(
      'ANGLE (Apple M4)'
    );
    expect(describeValue({ a: 1 })).toBe('{"a":1}');
  });

  it('has nothing to say about an image, or a loop', () => {
    expect(
      describeValue(createElement('img', { src: 'x', alt: '' }))
    ).toBeUndefined();
    const loop = {};
    loop.self = loop;
    expect(describeValue(loop)).toBeUndefined();
  });
});

describe('takeSnapshot', () => {
  const panels = [
    {
      title: 'One',
      data: [
        { name: 'Section', variant: 'header' },
        { name: 'Plain', value: 'x' },
        { name: 'Function', value: () => 7 },
        { name: 'Throws', value: () => ({ text: 'ok' }) },
        { name: 'Volatile', value: () => Math.random(), snapshot: false },
        { name: 'Looked up', value: () => 'unused', variant: 'auto' },
      ],
    },
    { title: 'Skipped', snapshot: false, data: [{ name: 'a', value: 1 }] },
    { title: 'Empty', data: [{ name: 'Section', variant: 'header' }] },
  ];

  it('reads every row that has something to say', () => {
    const snapshot = takeSnapshot(
      panels,
      () => ({ value: 'from the lookup' }),
      new Date('2026-12-21T14:05:00Z')
    );

    expect(snapshot).toEqual({
      app: 'infodump',
      version: 1,
      takenAt: '2026-12-21T14:05:00.000Z',
      rows: {
        One: {
          Plain: 'x',
          Function: '7',
          Throws: 'ok',
          'Looked up': 'from the lookup',
        },
      },
    });
  });

  it('leaves out an async row that has not been read yet', () => {
    const snapshot = takeSnapshot(panels, () => undefined);
    expect(snapshot.rows.One).not.toHaveProperty('Looked up');
    expect(snapshot.rows.One.Plain).toBe('x');
  });

  it('leaves out a row that gives a promise, which has no answer yet', () => {
    const snapshot = takeSnapshot(
      [
        {
          title: 'P',
          data: [{ name: 'Late', value: () => Promise.resolve(1) }],
        },
      ],
      () => undefined
    );
    expect(snapshot.rows).toEqual({});
  });
});

describe('parseSnapshot', () => {
  const good = {
    app: 'infodump',
    version: 1,
    takenAt: '2026-12-21T14:05:00.000Z',
    rows: { One: { a: 'x', b: 2 }, Two: 'nope' },
  };

  it('reads what takeSnapshot writes', () => {
    const written = takeSnapshot(
      [{ title: 'One', data: [{ name: 'a', value: 'x' }] }],
      () => undefined
    );
    expect(parseSnapshot(JSON.stringify(written)).rows).toEqual(written.rows);
  });

  it('keeps only strings, by panel and row', () => {
    expect(parseSnapshot(JSON.stringify(good)).rows).toEqual({
      One: { a: 'x' },
    });
  });

  it('says what is wrong with a file that is not a snapshot', () => {
    expect(() => parseSnapshot('not json')).toThrow('isn’t JSON');
    expect(() => parseSnapshot('[]')).toThrow('isn’t an infodump snapshot');
    expect(() =>
      parseSnapshot(JSON.stringify({ ...good, app: 'other' }))
    ).toThrow('isn’t an infodump snapshot');
    expect(() => parseSnapshot(JSON.stringify({ ...good, rows: 'x' }))).toThrow(
      'isn’t an infodump snapshot'
    );
    expect(() =>
      parseSnapshot(JSON.stringify({ ...good, version: 99 }))
    ).toThrow('different version');
  });

  it('treats a panel called __proto__ as a name, nothing more', () => {
    const snapshot = parseSnapshot(
      '{"app":"infodump","version":1,"rows":{"__proto__":{"polluted":"yes"}}}'
    );
    expect({}.polluted).toBeUndefined();
    expect(Object.getPrototypeOf(snapshot.rows)).toBe(Object.prototype);
    expect(Object.hasOwn(snapshot.rows, '__proto__')).toBe(true);
  });
});

describe('compareSnapshots', () => {
  const snap = rows => ({ app: 'infodump', version: 1, rows });

  it('lists the rows that say something different, and counts the rest', () => {
    const saved = snap({
      Network: { 'IP Address': '1.1.1.1', Country: 'US' },
      Display: { colorDepth: '30' },
    });
    const current = snap({
      Network: { 'IP Address': '2.2.2.2', Country: 'US' },
      Display: { colorDepth: '30' },
    });

    expect(compareSnapshots(saved, current)).toEqual({
      changed: [
        {
          panel: 'Network',
          name: 'IP Address',
          saved: '1.1.1.1',
          current: '2.2.2.2',
        },
      ],
      same: 2,
    });
  });

  it('counts a row only one of them has, with nothing on the other side', () => {
    const { changed } = compareSnapshots(
      snap({ A: { only: 'old', both: '1' } }),
      snap({ A: { both: '1', fresh: 'new' } })
    );

    expect(changed).toEqual([
      { panel: 'A', name: 'fresh', saved: undefined, current: 'new' },
      { panel: 'A', name: 'only', saved: 'old', current: undefined },
    ]);
  });

  it('finds nothing when they match', () => {
    const same = snap({ A: { x: '1' } });
    expect(compareSnapshots(same, same)).toEqual({ changed: [], same: 1 });
  });

  it('does not look up names that only exist on the prototype', () => {
    const { changed } = compareSnapshots(
      snap({ A: {} }),
      snap({ A: { constructor: 'x' } })
    );
    expect(changed).toEqual([
      { panel: 'A', name: 'constructor', saved: undefined, current: 'x' },
    ]);
  });
});

describe('snapshotFilename', () => {
  it('names the file for the day and minute', () => {
    expect(snapshotFilename(new Date(2026, 11, 3, 9, 7))).toBe(
      'infodump-2026-12-03-0907.json'
    );
  });
});

describe('describeRowValue', () => {
  const none = () => undefined;

  it('says a row the way takeSnapshot would', () => {
    expect(describeRowValue({ name: 'A', value: 'x' }, none)).toBe('x');
    expect(describeRowValue({ name: 'A', value: () => 4 }, none)).toBe('4');
  });

  it('says a row that is kept out of snapshots all the same (search reads it)', () => {
    expect(
      describeRowValue({ name: 'A', value: 'x', snapshot: false }, none)
    ).toBe('x');
  });

  it('has nothing for a heading, or an async row that has not arrived', () => {
    expect(
      describeRowValue({ name: 'H', variant: 'header', value: 'x' }, none)
    ).toBeUndefined();
    expect(
      describeRowValue({ name: 'A', variant: 'auto', value: () => 1 }, none)
    ).toBeUndefined();
  });

  it('reads an async row from what has arrived', () => {
    const fn = () => Promise.resolve('late');
    expect(
      describeRowValue({ name: 'A', variant: 'fetch', value: fn }, f =>
        f === fn ? { value: 'late' } : undefined
      )
    ).toBe('late');
  });

  it('lets a row say how an object value reads', () => {
    expect(
      describeRowValue(
        { name: 'A', value: { n: 2 }, describe: v => `n is ${v.n}` },
        none
      )
    ).toBe('n is 2');
    // And falls back if it cannot.
    expect(
      describeRowValue(
        {
          name: 'A',
          value: { text: 'shown' },
          describe: () => {
            throw new Error('no');
          },
        },
        none
      )
    ).toBe('shown');
  });
});
