import { describe, expect, it } from 'vitest';

import {
  agreement,
  calendarName,
  digitsIn,
  languageName,
  meanings,
  tipFor,
  yesNo,
} from './tips';

describe('tipFor', () => {
  it('asks the row about its value, and about the note a chip carries', () => {
    const row = { tip: (value, note) => `${value}/${note}` };
    expect(tipFor(row, 'a', 'b')).toBe('a/b');
  });

  it('says nothing for a row with no tip, or one that has nothing to say', () => {
    expect(tipFor({}, 'a')).toBeUndefined();
    expect(tipFor(undefined, 'a')).toBeUndefined();
    expect(tipFor({ tip: () => undefined }, 'a')).toBeUndefined();
    expect(tipFor({ tip: () => '' }, 'a')).toBeUndefined();
    expect(tipFor({ tip: () => 3 }, 'a')).toBeUndefined();
  });

  it('says nothing, rather than break the row, when the tip throws', () => {
    const row = {
      tip: () => {
        throw new Error('no');
      },
    };
    expect(tipFor(row, 'a')).toBeUndefined();
  });
});

describe('meanings', () => {
  const tip = meanings({ h12: 'Twelve.', h23: 'Twenty-four.' });

  it('says what a coded word means', () => {
    expect(tip('h12')).toBe('Twelve.');
    expect(tip('h23')).toBe('Twenty-four.');
  });

  it('knows no meaning for a word that is not in the table, even a built-in one', () => {
    expect(tip('h99')).toBeUndefined();
    expect(tip('constructor')).toBeUndefined();
    expect(tip(undefined)).toBeUndefined();
  });

  it('says each one in a list, leaving out those it does not know', () => {
    expect(tip(['h12', 'other', 'h23'])).toBe(
      'h12: Twelve.; h23: Twenty-four.'
    );
    expect(tip(['other'])).toBeUndefined();
  });
});

describe('yesNo', () => {
  const tip = yesNo('Yes.', 'No.');

  it('says what each answer means, and nothing for anything else', () => {
    expect(tip(true)).toBe('Yes.');
    expect(tip(false)).toBe('No.');
    expect(tip(undefined)).toBeUndefined();
    expect(tip('true')).toBeUndefined();
  });
});

describe('agreement', () => {
  it('says what a tick, a cross and a question mark mean', () => {
    expect(agreement(true)).toMatch(/^Agrees/);
    expect(agreement(false)).toMatch(/^Doesn’t agree: a website could notice/);
    expect(agreement(undefined)).toMatch(/^Couldn’t be checked/);
  });

  it('adds what disagreed', () => {
    expect(agreement(false, 'Win32')).toMatch(/^Doesn’t agree \(Win32\):/);
  });
});

describe('names for codes', () => {
  it('says what a language tag is called', () => {
    expect(languageName('fr', 'en')).toBe('French');
    expect(languageName('en-GB', 'en')).toBe('British English');
  });

  it('says it in the visitor’s own language', () => {
    expect(languageName('fr', 'fr')).toBe('français');
  });

  it('has no name for what is not a language, or is a code it can’t say', () => {
    expect(languageName('not a tag!', 'en')).toBeUndefined();
    expect(languageName('', 'en')).toBeUndefined();
    expect(languageName('en', 'not a tag!')).toBeUndefined();
  });

  it('says what a calendar is called', () => {
    expect(calendarName('gregory', 'en')).toBe('Gregorian Calendar');
    expect(calendarName('nope', 'en')).toBeUndefined();
  });

  it('shows how a numbering system writes digits', () => {
    expect(digitsIn('latn')).toBe('1234567890');
    expect(digitsIn('arab')).toBe('١٢٣٤٥٦٧٨٩٠');
    expect(digitsIn('nope')).toBeUndefined();
  });
});
