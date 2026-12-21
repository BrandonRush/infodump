import { describe, expect, it } from 'vitest';

import { cityOfColo, formatColo } from './colos';

describe('the data center names', () => {
  it('turns an airport code into the city', () => {
    expect(cityOfColo('ATL')).toBe('Atlanta');
    expect(cityOfColo('FRA')).toBe('Frankfurt');
    expect(cityOfColo('NRT')).toBe('Tokyo');
    expect(cityOfColo('GRU')).toBe('São Paulo');
  });

  it('does not mind the case', () => {
    expect(cityOfColo('atl')).toBe('Atlanta');
  });

  it('knows nothing of a code it was not given', () => {
    expect(cityOfColo('ZZZ')).toBeUndefined();
    expect(cityOfColo('')).toBeUndefined();
  });

  it('does not take a word on the object prototype for a city', () => {
    expect(cityOfColo('constructor')).toBeUndefined();
    expect(cityOfColo('__proto__')).toBeUndefined();
    expect(cityOfColo('toString')).toBeUndefined();
  });

  it('writes the city with its code, or the code by itself', () => {
    expect(formatColo('ATL')).toBe('Atlanta (ATL)');
    expect(formatColo('ZZZ')).toBe('ZZZ');
  });
});
