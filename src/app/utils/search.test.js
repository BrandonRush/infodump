import Fuse from 'fuse.js';
import { describe, expect, it } from 'vitest';

import { matchRows, queryFromUrl, searchPanels, urlWithQuery } from './search';

const noResults = () => undefined;

const panel = (title, data, summary = '') => ({ title, summary, data });

describe('matchRows', () => {
  const browser = panel('Browser', [
    { name: 'Browser', value: 'Chrome 149 · Blink', keywords: ['Engine'] },
    { name: 'Country', value: 'NZ' },
    { name: 'Heading', variant: 'header', value: 'Nothing' },
    { name: 'Cores', value: 8 },
  ]);

  it('finds a row by what it says', () => {
    expect([...matchRows(browser, 'blink', noResults)]).toEqual(['Browser']);
    expect([...matchRows(browser, 'nz', noResults)]).toEqual(['Country']);
  });

  it('finds a row by its name, or what else it answers to', () => {
    expect([...matchRows(browser, 'country', noResults)]).toEqual(['Country']);
    expect([...matchRows(browser, 'engine', noResults)]).toEqual(['Browser']);
  });

  it('wants every word, in any order', () => {
    expect([...matchRows(browser, 'blink chrome', noResults)]).toEqual([
      'Browser',
    ]);
    expect(matchRows(browser, 'chrome gecko', noResults).size).toBe(0);
  });

  it('ignores case and extra space', () => {
    expect([...matchRows(browser, '  CHROME   ', noResults)]).toEqual([
      'Browser',
    ]);
  });

  it('does not search on one letter, which would match nearly everything', () => {
    expect(matchRows(browser, 'c', noResults).size).toBe(0);
    expect(matchRows(browser, '', noResults).size).toBe(0);
    expect(matchRows(browser, '   ', noResults).size).toBe(0);
  });

  it('does not read a heading', () => {
    expect(matchRows(browser, 'nothing', noResults).size).toBe(0);
  });

  it('finds a number', () => {
    expect([...matchRows(browser, '8', noResults)]).toEqual([]);
    expect([
      ...matchRows({ data: [{ name: 'Cores', value: 12 }] }, '12', noResults),
    ]).toEqual(['Cores']);
  });

  it('reads an async row from what has arrived, and nothing from what has not', () => {
    const fn = () => Promise.resolve('Auckland');
    const city = panel('Network', [
      { name: 'City', variant: 'auto', value: fn },
    ]);

    expect(matchRows(city, 'auckland', noResults).size).toBe(0);
    expect([
      ...matchRows(city, 'auckland', f =>
        f === fn ? { value: 'Auckland' } : undefined
      ),
    ]).toEqual(['City']);
  });

  it('survives a row that cannot be read', () => {
    const broken = panel('Broken', [
      {
        name: 'Broken',
        value: () => {
          throw new Error('nope');
        },
      },
    ]);
    expect(matchRows(broken, 'broken', noResults).has('Broken')).toBe(true);
    expect(matchRows(broken, 'nope', noResults).size).toBe(0);
  });

  it('reads a value the way the page says it', () => {
    const tags = panel('Locale', [
      { name: 'languages', value: [{ label: 'fr-FR' }, 'en'] },
    ]);
    expect([...matchRows(tags, 'fr-fr', noResults)]).toEqual(['languages']);
  });
});

describe('searchPanels', () => {
  const panels = [
    panel('Network', [
      { name: 'Country', value: 'NZ' },
      { name: 'Latency', value: '12 ms' },
    ]),
    panel(
      'Fonts',
      [{ name: 'Fonts Found', value: '50 of 105' }],
      'Typefaces installed'
    ),
  ];
  const fuse = new Fuse(panels, {
    keys: ['title', 'summary', 'data.name'],
    threshold: 0.3,
    ignoreLocation: true,
  });

  it('shows the panels with a row that says it, and marks the rows', () => {
    const { titles, panels: marked } = searchPanels(
      panels,
      fuse,
      'NZ',
      noResults
    );

    expect([...titles]).toEqual(['Network']);
    expect(marked[0].data.map(row => row.matched)).toEqual([true, undefined]);
    // The originals are left as they were.
    expect(panels[0].data[0].matched).toBeUndefined();
  });

  it('leaves a panel with nothing found as the same object', () => {
    const { panels: marked } = searchPanels(panels, fuse, 'NZ', noResults);
    expect(marked[1]).toBe(panels[1]);
  });

  it('shows a panel Fuse finds roughly, without marking rows', () => {
    const { titles, panels: marked } = searchPanels(
      panels,
      fuse,
      'typefaces',
      noResults
    );
    expect(titles.has('Fonts')).toBe(true);
    expect(marked.every(item => item.data.every(row => !row.matched))).toBe(
      true
    );
  });

  it('shows nothing for something nobody says', () => {
    const { titles } = searchPanels(panels, fuse, 'zzzzzz', noResults);
    expect(titles.size).toBe(0);
  });
});

describe('queryFromUrl', () => {
  it('reads q from the query string', () => {
    expect(queryFromUrl('?q=gpu')).toBe('gpu');
    expect(queryFromUrl('?a=1&q=apple+m4')).toBe('apple m4');
    expect(queryFromUrl('?q=%20spaced%20')).toBe('spaced');
  });

  it('is empty when there is none', () => {
    expect(queryFromUrl('')).toBe('');
    expect(queryFromUrl('?a=1')).toBe('');
    expect(queryFromUrl('?q=')).toBe('');
  });
});

describe('urlWithQuery', () => {
  it('puts the query in, leaving the rest as it was', () => {
    expect(urlWithQuery('http://localhost:5176/#top', 'apple m4')).toBe(
      'http://localhost:5176/?q=apple+m4#top'
    );
    expect(urlWithQuery('http://localhost/?a=1', 'gpu')).toBe(
      'http://localhost/?a=1&q=gpu'
    );
  });

  it('replaces an earlier query', () => {
    expect(urlWithQuery('http://localhost/?q=old', 'new')).toBe(
      'http://localhost/?q=new'
    );
  });

  it('takes it off for an empty one', () => {
    expect(urlWithQuery('http://localhost/?q=old', '')).toBe(
      'http://localhost/'
    );
    expect(urlWithQuery('http://localhost/?q=old&a=1', '  ')).toBe(
      'http://localhost/?a=1'
    );
  });
});
