import { createElement } from 'react';
import { describe, expect, it } from 'vitest';

import { changeKey } from './changeKey';

describe('changeKey', () => {
  it('is the text itself for a string', () => {
    expect(changeKey('dark')).toBe('dark');
  });

  it('is the same for objects that look the same, and not otherwise', () => {
    expect(changeKey({ level: 0.5 })).toBe(changeKey({ level: 0.5 }));
    expect(changeKey({ level: 0.5 })).not.toBe(changeKey({ level: 0.4 }));
    expect(changeKey([1, 2])).not.toBe(changeKey([1, 2, 3]));
  });

  it('follows the picture of an image rather than its element', () => {
    const image = src => createElement('img', { src, alt: '' });
    expect(changeKey(image('a.png'))).toBe(changeKey(image('a.png')));
    expect(changeKey(image('a.png'))).not.toBe(changeKey(image('b.png')));
  });

  it('copes with what cannot be turned into JSON', () => {
    const loop = {};
    loop.self = loop;
    expect(typeof changeKey(loop)).toBe('string');
    expect(typeof changeKey(undefined)).toBe('string');
    expect(typeof changeKey(() => 1)).toBe('string');
  });
});
