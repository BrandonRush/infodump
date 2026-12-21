import { describe, expect, it } from 'vitest';

import panels from './index';
import { RISK, RISK_LEVELS, withRisk } from './risk';

// The panels as they were written, without the ratings added.
const raw = panels.map(panel => ({
  ...panel,
  data: panel.data.map(({ risk, ...row }) => row), // eslint-disable-line no-unused-vars
}));

describe('the ratings', () => {
  const rated = Object.entries(RISK).flatMap(([panel, byRow]) =>
    Object.entries(byRow).map(([name, level]) => ({ panel, name, level }))
  );

  it('are for real panels and real rows, so a rename cannot leave one behind', () => {
    for (const { panel, name } of rated) {
      const found = raw.find(item => item.title === panel);
      expect(found, panel).toBeDefined();
      expect(
        found.data.some(row => row.name === name),
        `${panel}: ${name}`
      ).toBe(true);
    }
  });

  it('are only high, medium or low', () => {
    for (const { panel, name, level } of rated) {
      expect(RISK_LEVELS, `${panel}: ${name}`).toContain(level);
    }
  });

  it('are on rows drawn one to a line, not on headings or chips', () => {
    for (const { panel, name } of rated) {
      const row = raw
        .find(item => item.title === panel)
        .data.find(item => item.name === name);
      expect(row.variant, `${panel}: ${name}`).not.toBe('header');
      expect(row.display, `${panel}: ${name}`).not.toBe('chip');
    }
  });

  it('cover what trackers are known to use', () => {
    const level = (panel, name) => RISK[panel][name];
    expect(level('Canvas', 'Fingerprint')).toBe('high');
    expect(level('Graphics', 'GPU')).toBe('high');
    expect(level('Fonts', 'Installed')).toBe('high');
    expect(level('Network', 'IP Address')).toBe('high');
    expect(level('Locale & Time', 'Time Zone')).toBe('high');
    expect(level('Display', 'Screen & Window')).toBe('high');
    // ...and that some things are only a small clue.
    expect(level('Display', 'Color')).toBe('low');
  });

  it('are plenty, across the levels', () => {
    expect(rated.length).toBeGreaterThanOrEqual(65);
    for (const wanted of RISK_LEVELS) {
      expect(
        rated.filter(item => item.level === wanted).length
      ).toBeGreaterThan(5);
    }
  });
});

describe('withRisk', () => {
  it('gives each rated row its rating, and leaves the others alone', () => {
    const [result] = withRisk([
      {
        title: 'Canvas',
        data: [
          { name: 'Fingerprint', value: 'x' },
          { name: 'Something Else', value: 'y' },
        ],
      },
    ]);

    expect(result.data[0]).toEqual({
      name: 'Fingerprint',
      value: 'x',
      risk: 'high',
    });
    expect(result.data[1]).toEqual({ name: 'Something Else', value: 'y' });
  });

  it('keeps the same function for a row, which is what its result is remembered by', () => {
    const value = () => 'x';
    const [result] = withRisk([
      { title: 'Canvas', data: [{ name: 'Fingerprint', value }] },
    ]);
    expect(result.data[0].value).toBe(value);
  });

  it('leaves a panel with no ratings as it is', () => {
    const panel = { title: 'Permissions', data: [{ name: 'camera' }] };
    expect(withRisk([panel])[0]).toBe(panel);
  });

  it('has rated the real data', () => {
    const fingerprint = panels
      .find(panel => panel.title === 'Canvas')
      .data.find(row => row.name === 'Fingerprint');
    expect(fingerprint.risk).toBe('high');
  });

  it('does not take a name from the object prototype for a rating', () => {
    const [result] = withRisk([
      { title: 'Canvas', data: [{ name: 'constructor' }] },
    ]);
    expect(result.data[0]).not.toHaveProperty('risk');
  });
});
