import { NO_SUPPORT } from '../utils/format';
import { yesNo } from '../utils/tips';
import { isShortAppVersion } from '../utils/useragent';
import { getClientHints, getParser } from './client';

const uaData = () => window.navigator.userAgentData;

function getBrowser() {
  // Brave sends a stock Chrome User-Agent, but exposes `navigator.brave`.
  return window.navigator.brave ? 'Brave' : getParser().getBrowserName();
}

function getBrowserArt(name = '') {
  switch (name.toUpperCase().replace(/\s/g, '')) {
    case 'FIREFOX':
      return 'browser/firefox.svg';
    case 'CHROME':
      return 'browser/chrome.svg';
    case 'INTERNETEXPLORER':
      return 'browser/ie.svg';
    case 'SAFARI':
      return 'browser/safari.svg';
    case 'MICROSOFTEDGE':
      return 'browser/microsoftedge.svg';
    case 'OPERA':
      return 'browser/opera.svg';
    case 'BRAVE':
      return 'browser/brave.svg';
    case 'PLAYSTATION4':
      return 'browser/playstation.svg';
    default:
      return 'browser.svg';
  }
}

/** The browser, its version and its engine on one line: "Chrome 149.0.7827.55 · Blink". */
function getBrowserSummary() {
  const parser = getParser();
  const name = getBrowser();
  const version = parser.getBrowserVersion();
  const engine = parser.getEngineName();
  const browser = [name, version].filter(Boolean).join(' ');
  return [browser, engine].filter(Boolean).join(' · ') || undefined;
}

// A brand list always has a made-up name in it, spelled differently each
// release, so that no site can count on the list's order or its length.
const DECOY = /^not.{0,2}a.{0,2}brand$/i;

const brandNote = brand => {
  if (DECOY.test(brand)) {
    return 'A made-up name the browser adds on purpose, so sites can’t rely on this list.';
  }
  return brand === 'Chromium'
    ? 'The open-source engine behind Chrome, Edge, Brave and Opera.'
    : undefined;
};

const majorOf = version => String(version).split('.')[0];

/**
 * The names the browser goes by ("Chromium", and a made-up one that keeps
 * sites from relying on the order), each with its major version. The whole
 * version, where the browser gives it, is the tag's tooltip.
 */
async function getBrands() {
  const hints = await getClientHints();
  const full = hints?.fullVersionList;
  const list = full?.length ? full : uaData()?.brands;
  if (!list?.length) return NO_SUPPORT;

  return list.map(({ brand, version }) => {
    const label = `${brand} ${majorOf(version)}`;
    const title = `${brand} ${version}`;
    const note = brandNote(brand);
    if (note) return { label, title: `${title}\n${note}` };
    return title === label ? { label } : { label, title };
  });
}

// What the oldest of these say is the same in every browser.
const frozen = () =>
  'A fixed value kept for old websites: it says nothing about your browser.';

const data = [
  {
    name: 'Browser',
    value: getBrowserSummary,
    keywords: ['Version', 'Engine'],
  },
  {
    name: 'Brands',
    value: getBrands,
    variant: 'auto',
    display: 'tags',
    weight: 2,
    keywords: ['Full Version List'],
  },
  {
    name: 'Mobile',
    value: () => uaData()?.mobile ?? NO_SUPPORT,
    tip: yesNo(
      'The browser says it is on a phone-style device.',
      'The browser says it is not on a phone-style device.'
    ),
  },
  // The values below are frozen by modern browsers (kept for compatibility).
  {
    name: 'userAgent',
    value: () => window.navigator.userAgent,
    // It wraps onto three lines.
    weight: 3.3,
  },
  {
    // The user agent again, less its "Mozilla/" (so usually just "Same as").
    // Firefox only gives the start of it, which is nothing to point out.
    name: 'appVersion',
    value: () => {
      const { appVersion, userAgent } = window.navigator;
      if (isShortAppVersion(appVersion, userAgent)) return appVersion;
      return {
        text: appVersion,
        other: userAgent.replace(/^Mozilla\//, ''),
        otherName: 'userAgent',
      };
    },
    display: 'same-as',
    tip: value =>
      typeof value === 'string'
        ? 'Firefox shortens this on purpose. The rest is in userAgent.'
        : undefined,
  },
  { name: 'appName', value: () => window.navigator.appName, tip: frozen },
  {
    name: 'appCodeName',
    value: () => window.navigator.appCodeName,
    tip: frozen,
  },
  { name: 'product', value: () => window.navigator.product, tip: frozen },
  {
    name: 'productSub',
    value: () => window.navigator.productSub,
    tip: frozen,
  },
  { name: 'vendor', value: () => window.navigator.vendor },
  { name: 'vendorSub', value: () => window.navigator.vendorSub },
];

const browserPanel = {
  title: 'Browser',
  summary: 'Information about your current browser.',
  icon: <i className="icon mr-2 ion-md-browsers" />,
  // A function so the logo follows the user agent if it changes.
  art: () => getBrowserArt(getBrowser()),
  data,
};

export default browserPanel;
