import { describe, expect, it } from 'vitest';

import { groupRows } from './rows';

const chip = name => ({ name, display: 'chip' });
const row = name => ({ name });
const header = name => ({ name, variant: 'header' });

const shape = groups =>
  groups.map(group =>
    group.rows ? group.rows.map(item => item.name) : group.row.name
  );

describe('groupRows', () => {
  it('packs a run of chips into one grid', () => {
    expect(shape(groupRows([chip('a'), chip('b'), chip('c')]))).toEqual([
      ['a', 'b', 'c'],
    ]);
  });

  it('leaves a lone chip as an ordinary row', () => {
    expect(shape(groupRows([row('x'), chip('a'), row('y')]))).toEqual([
      'x',
      'a',
      'y',
    ]);
  });

  it('ends a run at any other row, and at a section header', () => {
    expect(
      shape(
        groupRows([
          chip('a'),
          chip('b'),
          row('x'),
          chip('c'),
          chip('d'),
          header('Section'),
          chip('e'),
          chip('f'),
        ])
      )
    ).toEqual([['a', 'b'], 'x', ['c', 'd'], 'Section', ['e', 'f']]);
  });

  it('keeps every row, in order', () => {
    const rows = [row('a'), chip('b'), chip('c'), header('d'), chip('e')];
    expect(shape(groupRows(rows)).flat()).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('copes with nothing at all', () => {
    expect(groupRows([])).toEqual([]);
  });
});
