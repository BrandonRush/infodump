import { formatBytes, formatDuration, NO_SUPPORT } from '../utils/format';
import { formatProtocol } from '../utils/transport';
import { getHttpVersion } from './api';
import { once } from './client';
import { poll } from './history';
import { onNetworkSwitch } from './live';

const navigation = () => performance.getEntriesByType?.('navigation')?.[0];

// The page's own timings aren't final until it has finished loading.
const whenLoaded = once(
  () =>
    new Promise(resolve => {
      const settle = () => setTimeout(resolve, 0); // after the load handlers
      if (document.readyState === 'complete') settle();
      else window.addEventListener('load', settle, { once: true });
    })
);

/**
 * The page's load as a waterfall: DNS and connecting are stretches of time
 * (they start and end at some point), the rest are moments since navigation
 * began (so they run from zero).
 */
async function getTimeline() {
  await whenLoaded();
  const entry = navigation();
  if (!entry) return undefined;

  const stretch = (name, start, end) => ({
    name,
    start,
    end,
    text: formatDuration(end - start),
  });
  const moment = (name, at) =>
    Number.isFinite(at) ? stretch(name, 0, at) : undefined;
  // Browsers don't record paints for a tab that has never been visible.
  const paint = name =>
    performance.getEntriesByType?.('paint')?.find(item => item.name === name)
      ?.startTime;

  return [
    stretch('DNS Lookup', entry.domainLookupStart, entry.domainLookupEnd),
    stretch('Connection', entry.connectStart, entry.connectEnd),
    moment('Time to First Byte', entry.responseStart),
    moment('First Paint', paint('first-paint')),
    moment('First Contentful Paint', paint('first-contentful-paint')),
    moment('DOM Content Loaded', entry.domContentLoadedEventEnd),
    moment('Load Event', entry.loadEventEnd),
  ].filter(Boolean);
}

/**
 * The finest difference between two readings of the clock. Browsers blur
 * performance.now() on purpose; this shows how much.
 */
const getTimerResolution = once(() => {
  let smallest = Infinity;
  for (let i = 0; i < 20; i += 1) {
    const start = performance.now();
    let now = start;
    for (let spins = 0; now === start && spins < 1e6; spins += 1) {
      now = performance.now();
    }
    if (now > start) smallest = Math.min(smallest, now - start);
  }
  return Number.isFinite(smallest) ? formatDuration(smallest) : undefined;
});

// performance.memory: Chromium only.
function getHeap() {
  const used = performance.memory?.usedJSHeapSize;
  const limit = performance.memory?.jsHeapSizeLimit;
  if (!Number.isFinite(used) || !(limit > 0)) return NO_SUPPORT;

  return {
    fraction: used / limit,
    text: `${formatBytes(used)} of ${formatBytes(limit)}`,
    warn: used / limit > 0.8,
  };
}

/** The HTTP version this page came over, and the one the server details came over to compare. */
async function getNegotiatedProtocol() {
  await whenLoaded();
  const text = formatProtocol(navigation()?.nextHopProtocol);
  if (!text) return NO_SUPPORT;

  const other = formatProtocol(await getHttpVersion());
  return other ? { text, other, otherName: 'Transport' } : text;
}

const data = [
  {
    // How this page was fetched, next to how the request for the Network
    // panel's server details was: usually the same.
    name: 'Negotiated Protocol',
    value: getNegotiatedProtocol,
    variant: 'auto',
    display: 'same-as',
    live: [onNetworkSwitch],
    keywords: ['HTTP Version', 'h2', 'h3'],
  },
  {
    name: 'Load Timeline',
    value: getTimeline,
    variant: 'auto',
    display: 'timeline',
    weight: 7,
    snapshot: false,
    keywords: [
      'DNS Lookup',
      'Connection',
      'Time to First Byte',
      'First Paint',
      'First Contentful Paint',
      'DOM Content Loaded',
      'Load Event',
    ],
  },
  {
    name: 'Timer Resolution',
    value: getTimerResolution,
    variant: 'auto',
    snapshot: false,
  },
  {
    name: 'JS Heap',
    value: getHeap,
    display: 'meter',
    weight: 2.2,
    keywords: ['JS Heap Used', 'JS Heap Limit'],
    snapshot: false,
    history: {
      label: 'JS heap',
      format: formatBytes,
      sample: poll(() => performance.memory?.usedJSHeapSize),
    },
  },
];

const performancePanel = {
  title: 'Performance',
  summary: 'How this page loaded for you, as measured by your browser.',
  icon: <i className="icon mr-2 ion-md-speedometer" />,
  data,
};

export default performancePanel;
