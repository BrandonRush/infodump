import { formatColo } from '../utils/colos';
import {
  countryFlag,
  formatSupport,
  NO_SUPPORT,
  withUnit,
} from '../utils/format';
import { meanings, yesNo } from '../utils/tips';
import { transportParts } from '../utils/transport';
import { peerConnectionClass } from '../utils/webrtc';
import {
  getCountryCode,
  getDataCenter,
  getHttpUserAgent,
  getHttpVersion,
  getIP,
  getKeyExchange,
  getTlsVersion,
  getWarp,
} from './api';
import { chip } from './flags';
import { poll } from './history';
import { onEvent, onNetworkSwitch, onWindow } from './live';

// Network Information API: Chromium browsers only.
const getConnection = () => window.navigator.connection;

// What the server saw of us is asked for again when the network switches.
const SERVER_SIDE = [onNetworkSwitch];
const CONNECTION = [onEvent(getConnection, 'change')];

async function getCountry() {
  const code = await getCountryCode();
  if (!code) return undefined;

  let label = code;
  try {
    const name = new Intl.DisplayNames([window.navigator.language], {
      type: 'region',
    }).of(code);
    if (name && name !== code) label = `${name} (${code})`;
  } catch {
    // Without a name the code will have to do.
  }

  const emoji = countryFlag(code);
  return emoji ? `${emoji} ${label}` : label;
}

/**
 * The User-Agent header the server received, next to the one the browser
 * reports: the two should be the same, and when they aren't, it shows.
 */
async function getHeaderUserAgent() {
  const text = await getHttpUserAgent();
  if (!text) return undefined;

  return {
    text,
    other: window.navigator.userAgent,
    otherName: 'userAgent',
  };
}

/** The data center's city and code: "Atlanta (ATL)". */
async function getDataCenterName() {
  const code = await getDataCenter();
  return code ? formatColo(code) : undefined;
}

/** Whether the server saw the visitor behind Cloudflare's WARP (its own VPN). */
async function getWarpOn() {
  const warp = await getWarp();
  if (!warp) return undefined;
  return warp !== 'off';
}

/** How the connection to the server was made: `{ http, tls, kex }`. */
async function getTransport() {
  const [http, tls, kex] = await Promise.all([
    getHttpVersion(),
    getTlsVersion(),
    getKeyExchange(),
  ]);
  return http || tls || kex ? { http, tls, kex } : undefined;
}

// How the browser rates a connection: by the speed it has measured lately.
const RATINGS = meanings({
  '4g': 'Rated 4g from measured speed: fast enough for video calls.',
  '3g': 'Rated 3g from measured speed: fine for browsing, slow for video.',
  '2g': 'Rated 2g from measured speed: only small pages load quickly.',
  'slow-2g': 'Rated slow-2g from measured speed: barely usable.',
});

// How many of the four bars each effective connection type gets.
const SIGNAL_LEVELS = { 'slow-2g': 1, '2g': 2, '3g': 3, '4g': 4 };

/**
 * What the browser measures of the connection, as signal bars and a line:
 * "4g · 10 Mbps · 50 ms". (Network Information API: Chromium browsers only.)
 */
function getConnectionSummary() {
  const connection = getConnection();
  if (!connection) return NO_SUPPORT;

  const { effectiveType, downlink, rtt, saveData } = connection;
  const text = [
    effectiveType,
    withUnit(downlink, ' Mbps'),
    withUnit(rtt, ' ms'),
    saveData ? 'data saver' : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
  if (!text) return NO_SUPPORT;

  return {
    level: SIGNAL_LEVELS[effectiveType] ?? 0,
    effective: effectiveType,
    saveData: Boolean(saveData),
    text,
  };
}

const data = [
  { name: 'IP Address', value: getIP, variant: 'auto', live: SERVER_SIDE },
  { name: 'Country', value: getCountry, variant: 'auto', live: SERVER_SIDE },
  {
    name: 'Cloudflare Data Center',
    value: getDataCenterName,
    variant: 'auto',
    live: SERVER_SIDE,
    keywords: ['Colo', 'Datacenter'],
  },
  {
    name: 'User Agent (HTTP Header)',
    value: getHeaderUserAgent,
    variant: 'auto',
    display: 'same-as',
    live: SERVER_SIDE,
  },
  {
    name: 'Transport',
    value: getTransport,
    variant: 'auto',
    display: 'transport',
    weight: 2.5,
    live: SERVER_SIDE,
    keywords: [
      'HTTP Version',
      'TLS Version',
      'Key Exchange',
      'HTTP/2',
      'HTTP/3',
      'Post-quantum',
    ],
    describe: value => transportParts(value).join(', '),
  },
  {
    name: 'type',
    value: () => getConnection()?.type ?? NO_SUPPORT,
    live: CONNECTION,
    tip: meanings({
      wifi: 'Connected over Wi-Fi.',
      cellular: 'Connected over a mobile network.',
      ethernet: 'Connected by cable.',
      bluetooth: 'Connected over Bluetooth.',
      none: 'Not connected.',
      other: 'Connected some other way.',
      unknown: 'The browser can’t tell.',
    }),
  },
  {
    name: 'Connection',
    value: getConnectionSummary,
    display: 'signal',
    live: CONNECTION,
    tip: value =>
      typeof value === 'object' ? RATINGS(value.effective) : undefined,
    keywords: [
      'effectiveType',
      'downlink',
      'rtt',
      'saveData',
      'Speed',
      'Latency',
    ],
    // What matters about it for comparing: how good the connection is, not
    // the speed it measured a moment ago.
    describe: ({ effective, saveData }) =>
      `${effective ?? 'unknown'}${saveData ? ', data saver' : ''}`,
    history: {
      label: 'Round-trip time',
      format: value => `${Math.round(value)} ms`,
      sample: poll(() => getConnection()?.rtt),
    },
    weight: 1.7,
  },
  chip({
    name: 'onLine',
    value: () => window.navigator.onLine,
    live: [onWindow('online', 'offline')],
    tip: yesNo(
      'The browser thinks it has a network connection.',
      'The browser thinks it is offline.'
    ),
  }),
  chip({ name: 'API Support', value: () => formatSupport(getConnection()) }),
  chip({
    name: 'WARP',
    tip: yesNo(
      'The server saw you behind Cloudflare WARP, its own VPN.',
      'You are not using Cloudflare WARP.'
    ),
    value: getWarpOn,
    variant: 'auto',
    live: SERVER_SIDE,
  }),
  {
    // Asks the browser what it would give away, and compares it with the
    // address above.
    name: 'WebRTC',
    value: () => (peerConnectionClass() ? { publicIp: getIP } : NO_SUPPORT),
    display: 'test-webrtc',
    weight: 2.2,
    snapshot: false,
    keywords: ['WebRTC leak', 'STUN', 'Leak test', 'Local IP'],
  },
];

const networkPanel = {
  title: 'Network',
  summary:
    "Your connection. The address and server-side details are read from Cloudflare's trace endpoint.",
  icon: <i className="icon mr-2 ion-md-pulse" />,
  data,
};

export default networkPanel;
