import { describe, expect, it } from 'vitest';

import { isShortAppVersion, tokenizeUserAgent } from './useragent';

const CHROME =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.8078.129 Safari/537.36';

describe('isShortAppVersion', () => {
  const gecko = platform =>
    `Mozilla/5.0 (${platform}; rv:150.0) Gecko/20100101 Firefox/150.0`;

  it('knows the short form Firefox gives on every system', () => {
    for (const [appVersion, platform] of [
      ['5.0 (Macintosh)', 'Macintosh; Intel Mac OS X 10.15'],
      ['5.0 (Windows)', 'Windows NT 10.0; Win64; x64'],
      ['5.0 (X11)', 'X11; Linux x86_64'],
      ['5.0 (Android 16)', 'Android 16; Mobile'],
    ]) {
      expect(isShortAppVersion(appVersion, gecko(platform)), appVersion).toBe(
        true
      );
    }
  });

  it('does not excuse a system the user agent does not name', () => {
    const mac = gecko('Macintosh; Intel Mac OS X 10.15');
    expect(isShortAppVersion('5.0 (Windows)', mac)).toBe(false);
    expect(isShortAppVersion('5.0 (Mac)', mac)).toBe(false);
  });

  it('does not excuse a browser that gives the whole of it', () => {
    expect(isShortAppVersion('5.0 (Macintosh)', CHROME)).toBe(false);
    expect(isShortAppVersion(CHROME.replace('Mozilla/', ''), CHROME)).toBe(
      false
    );
  });

  it('copes with nothing', () => {
    expect(isShortAppVersion('', '')).toBe(false);
    expect(isShortAppVersion(undefined, undefined)).toBe(false);
  });
});

const roles = text =>
  tokenizeUserAgent(text).map(({ text: part, role }) => [part, role]);

describe('tokenizeUserAgent', () => {
  it('splits a Chromium string into its products and comments', () => {
    expect(roles(CHROME)).toEqual([
      ['Mozilla/5.0', 'compat'],
      ['(Macintosh; Intel Mac OS X 10_15_7)', 'platform'],
      ['AppleWebKit/537.36', 'compat'],
      ['(KHTML, like Gecko)', 'compat'],
      ['Chrome/156.0.8078.129', 'browser'],
      ['Safari/537.36', 'compat'],
    ]);
  });

  it('gives the text back whole when the parts are joined', () => {
    expect(
      tokenizeUserAgent(CHROME)
        .map(({ text }) => text)
        .join(' ')
    ).toBe(CHROME);
  });

  it('finds the browser in other strings', () => {
    const gecko =
      'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0';
    expect(roles(gecko).filter(([, role]) => role === 'browser')).toEqual([
      ['Firefox/140.0', 'browser'],
    ]);
    expect(roles(gecko)).toContainEqual(['Gecko/20100101', 'compat']);

    const safari =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
    expect(roles(safari)).toContainEqual(['Version/18.0', 'browser']);
    expect(roles(safari)).toContainEqual(['Mobile/15E148', 'device']);
  });

  it('calls a part it does not know "other"', () => {
    expect(tokenizeUserAgent(`${CHROME} Mystery/1`).at(-1)).toEqual({
      text: 'Mystery/1',
      role: 'other',
    });
  });

  it('knows an old Opera', () => {
    const opera =
      'Opera/9.80 (Windows NT 6.1; U; en) Presto/2.12.388 Version/12.16';
    expect(roles(opera)).toContainEqual(['Presto/2.12.388', 'compat']);
    expect(roles(opera)).toContainEqual(['Version/12.16', 'browser']);
  });

  it('copes with nothing', () => {
    expect(tokenizeUserAgent('')).toEqual([]);
    expect(tokenizeUserAgent(undefined)).toEqual([]);
  });
});
