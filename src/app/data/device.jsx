import { formatSupport, NO_SUPPORT } from '../utils/format';
import { meanings } from '../utils/tips';
import { getClientHints, getParser, onceUntilRefresh } from './client';
import { poll } from './history';
import { onEvent } from './live';

const { navigator } = window;

async function getProduct() {
  const hints = await getClientHints();
  return hints?.model || getParser().getPlatform().model;
}

// Battery Status API: Chromium browsers only.
const getBattery = onceUntilRefresh(async () => {
  try {
    return (await navigator.getBattery?.()) ?? null;
  } catch {
    return null;
  }
});

/** The battery as a bar: how full it is, and whether it is charging. */
async function getBatteryMeter() {
  const battery = await getBattery();
  if (!battery) return NO_SUPPORT;

  const { level, charging } = battery;
  return {
    fraction: level,
    text: `${Math.round(level * 100)}%`,
    ...(charging ? { note: 'Charging', icon: 'ion-md-flash' } : {}),
    warn: level <= 0.2 && !charging,
  };
}

const TYPE_ICONS = {
  desktop: 'ion-md-desktop',
  mobile: 'ion-md-phone-portrait',
  tablet: 'ion-md-tablet-portrait',
  tv: 'ion-md-tv',
};

/** The kind of device, with a picture of one where there is one. */
function getDeviceType() {
  const text = getParser().getPlatformType();
  if (!text) return undefined;
  return TYPE_ICONS[text] ? { text, icon: TYPE_ICONS[text] } : text;
}

/** The logical processors, as that many squares. */
function getCores() {
  const count = navigator.hardwareConcurrency;
  return Number.isFinite(count) && count > 0
    ? { count, text: String(count) }
    : undefined;
}

// Browsers report memory in rounded steps and never more than this, so a bar
// is of how much of that top step there is.
const MOST_REPORTED_GB = 8;

function getMemory() {
  const gb = navigator.deviceMemory;
  if (!Number.isFinite(gb)) return NO_SUPPORT;
  return {
    fraction: Math.min(1, gb / MOST_REPORTED_GB),
    text: `${gb} GB`,
  };
}

// The two top rows of letters: enough to tell the common layouts apart.
const KEY_ROWS = [
  [
    'KeyQ',
    'KeyW',
    'KeyE',
    'KeyR',
    'KeyT',
    'KeyY',
    'KeyU',
    'KeyI',
    'KeyO',
    'KeyP',
  ],
  [
    'KeyA',
    'KeyS',
    'KeyD',
    'KeyF',
    'KeyG',
    'KeyH',
    'KeyJ',
    'KeyK',
    'KeyL',
    'Semicolon',
  ],
];

/** The layout's name, guessed from what three letter keys produce, and what the keys type. */
async function getKeyboardLayout() {
  try {
    const map = await navigator.keyboard?.getLayoutMap?.();
    if (!map) return NO_SUPPORT;
    if (map.size === 0) return undefined; // the browser won't say right now

    const [q, w, y] = ['KeyQ', 'KeyW', 'KeyY'].map(code => map.get(code));
    let text;
    if (q === 'q' && w === 'w' && y === 'y') text = 'QWERTY';
    else if (q === 'a' && w === 'z') text = 'AZERTY';
    else if (q === 'q' && w === 'w' && y === 'z') text = 'QWERTZ';
    else if (q === "'") text = 'Dvorak';
    else
      text = `Other (Q, W, Y keys type ${q ?? '?'}, ${w ?? '?'}, ${y ?? '?'})`;

    return {
      text,
      rows: KEY_ROWS.map(row => row.map(code => map.get(code) ?? '?')),
    };
  } catch {
    return NO_SUPPORT;
  }
}

const data = [
  { name: 'Product', value: getProduct, variant: 'auto' },
  { name: 'Manufacturer', value: () => getParser().getPlatform().vendor },
  { name: 'Type', value: getDeviceType, display: 'glyph' },
  {
    name: 'platform',
    value: () => navigator.platform,
    tip: meanings({
      MacIntel: 'Every Mac says this, even ones with an Apple chip.',
      Win32: 'Every Windows PC says this, 64-bit ones too.',
      'Linux x86_64': 'Linux on a 64-bit Intel or AMD processor.',
    }),
  },
  {
    name: 'hardwareConcurrency',
    value: getCores,
    display: 'cores',
    keywords: ['Cores', 'Processors', 'Threads', 'CPU'],
  },
  {
    name: 'deviceMemory',
    value: getMemory,
    display: 'meter',
    tip: value =>
      typeof value === 'object'
        ? 'Rounded down to a power of two and capped at 8 GB, so it never gives your exact amount.'
        : undefined,
    keywords: ['Memory', 'RAM'],
  },
  { name: 'maxTouchPoints', value: () => navigator.maxTouchPoints },
  {
    name: 'Touch Events',
    value: () => formatSupport('ontouchstart' in window),
  },
  {
    name: 'Keyboard Layout',
    value: getKeyboardLayout,
    variant: 'auto',
    display: 'keyboard-layout',
    weight: 3,
    live: [onEvent(() => navigator.keyboard, 'layoutchange')],
  },
  {
    name: 'Battery',
    value: getBatteryMeter,
    variant: 'auto',
    display: 'meter',
    keywords: ['Battery Level', 'Charging'],
    snapshot: false,
    weight: 2.1,
    tip: value =>
      value?.warn ? 'Running low: 20% or less, and not charging.' : undefined,
    live: [onEvent(getBattery, 'levelchange', 'chargingchange')],
    history: {
      label: 'Battery',
      format: value => `${Math.round(value * 100)}%`,
      sample: poll(async () => (await getBattery())?.level),
    },
  },
];

const devicePanel = {
  title: 'Device',
  summary: 'Learn specs of your current device.',
  icon: <i className="icon mr-2 ion-ios-desktop" />,
  data,
};

export default devicePanel;
