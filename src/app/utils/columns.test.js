import { describe, expect, test } from 'vitest';

import { distribute, panelWeight } from './columns';

describe('distribute', () => {
  test('fills columns left to right when everything is the same height', () => {
    expect(distribute(['a', 'b', 'c', 'd', 'e'], 3)).toEqual([
      ['a', 'd'],
      ['b', 'e'],
      ['c'],
    ]);
  });

  test('puts the next item in the shortest column', () => {
    const weights = { tall: 10, a: 1, b: 1, c: 1 };
    expect(
      distribute(['tall', 'a', 'b', 'c'], 2, item => weights[item])
    ).toEqual([['tall'], ['a', 'b', 'c']]);
  });

  test('a single column keeps everything in order', () => {
    expect(distribute([1, 2, 3], 1)).toEqual([[1, 2, 3]]);
  });

  test('never drops or duplicates items', () => {
    const items = Array.from({ length: 11 }, (_, i) => i);
    expect(
      distribute(items, 4)
        .flat()
        .sort((a, b) => a - b)
    ).toEqual(items);
  });
});

describe('panelWeight', () => {
  test('counts rows, with section headers lighter than rows', () => {
    const panel = {
      data: [{ name: 'a' }, { name: 'b' }, { variant: 'header' }],
    };
    const plain = { data: [{ name: 'a' }, { name: 'b' }, { name: 'c' }] };
    expect(panelWeight(panel)).toBeLessThan(panelWeight(plain));
    expect(panelWeight({ data: [] })).toBeGreaterThan(0);
  });

  test('a row can say it is taller than one line', () => {
    const plain = { data: [{ name: 'a' }, { name: 'b' }] };
    const tall = { data: [{ name: 'a' }, { name: 'b', weight: 4 }] };
    expect(panelWeight(tall) - panelWeight(plain)).toBe(3);
  });

  const chip = name => ({ name, display: 'chip' });
  const grid = names => ({ data: names.map(chip) });

  test('chips packed side by side take less room than a row each', () => {
    const names = ['alpha', 'beta', 'gamma', 'delta', 'omega', 'sigma'];
    const rows = { data: names.map(name => ({ name })) };

    expect(panelWeight(grid(names))).toBeLessThan(panelWeight(rows));
    expect(panelWeight(grid(names))).toBeGreaterThan(panelWeight({ data: [] }));
  });

  test('chips with long names wrap onto more lines than short ones', () => {
    const short = grid(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    const long = grid(
      ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(name => name.repeat(14))
    );

    expect(panelWeight(long)).toBeGreaterThan(panelWeight(short));
  });

  test('a chip on its own is drawn as a row, so it weighs one', () => {
    const lone = { data: [{ name: 'x' }, chip('a'), { name: 'y' }] };
    const plain = { data: [{ name: 'x' }, { name: 'a' }, { name: 'y' }] };

    expect(panelWeight(lone)).toBe(panelWeight(plain));
  });

  test('a bar makes a row taller', () => {
    const plain = { data: [{ name: 'a' }] };
    const bar = { data: [{ name: 'a', display: 'meter' }] };

    expect(panelWeight(bar)).toBeGreaterThan(panelWeight(plain));
  });

  test('an explicit weight wins over how a row is displayed', () => {
    const rows = { data: [{ name: 'a' }, { name: 'b' }] };
    const heavy = {
      data: [{ name: 'a', display: 'chip', weight: 3 }, { name: 'b' }],
    };

    expect(panelWeight(heavy) - panelWeight(rows)).toBe(2);
  });
});
