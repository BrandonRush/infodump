// What the parts of a User-Agent string are for. The string is made of
// "Name/version" products and (bracketed) comments, most of which are claims
// made for the sake of sites that look for them, not facts about the browser.
const PRODUCT_ROLES = {
  mozilla: 'compat',
  applewebkit: 'compat',
  safari: 'compat',
  gecko: 'compat',
  presto: 'compat',
  chrome: 'browser',
  crios: 'browser',
  firefox: 'browser',
  fxios: 'browser',
  edg: 'browser',
  edga: 'browser',
  edgios: 'browser',
  opr: 'browser',
  samsungbrowser: 'browser',
  version: 'browser',
  mobile: 'device',
};

const PLATFORM =
  /Windows|Macintosh|Mac OS|X11|Linux|Android|iPhone|iPad|CrOS|FreeBSD/;

const COMMENT_ROLES = [
  { test: text => PLATFORM.test(text), role: 'platform' },
  { test: text => /KHTML/.test(text) && /Gecko/.test(text), role: 'compat' },
];

/**
 * Whether `appVersion` is the short form Firefox gives on purpose: just
 * "5.0 (Macintosh)", where other browsers repeat the whole User-Agent. The
 * system in it still has to be the one a Firefox User-Agent starts with.
 */
export function isShortAppVersion(appVersion, userAgent) {
  const system = /^5\.0 \(([^;)]+)\)$/.exec(appVersion ?? '')?.[1];
  const full = /^Mozilla\/5\.0 \(([^)]*)\) Gecko\//.exec(userAgent ?? '')?.[1];
  if (!system || !full?.startsWith(system)) return false;
  // "Windows" stands for "Windows NT 10.0", but "Mac" isn't "Macintosh".
  return !/^\w/.test(full.slice(system.length));
}

/**
 * Breaks a User-Agent string into its parts, each `{ text, role }`: `role` is
 * what it is for (the real browser, the platform, a compatibility claim, the
 * device, or something else).
 */
export function tokenizeUserAgent(userAgent) {
  const tokens = [];

  for (const [, comment, product] of String(userAgent ?? '').matchAll(
    /\(([^)]*)\)|([^\s()]+)/g
  )) {
    if (comment !== undefined) {
      const known = COMMENT_ROLES.find(({ test }) => test(comment));
      tokens.push({ text: `(${comment})`, role: known?.role ?? 'other' });
    } else {
      const name = product.split('/')[0].toLowerCase();
      tokens.push({ text: product, role: PRODUCT_ROLES[name] ?? 'other' });
    }
  }

  return tokens;
}
