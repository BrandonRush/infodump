import { formatBytes, NO_SUPPORT } from '../utils/format';
import { onceUntilRefresh } from './client';
import { chip, flag } from './flags';

const { navigator } = window;

const getEstimate = onceUntilRefresh(async () => {
  try {
    return (await navigator.storage?.estimate?.()) ?? null;
  } catch {
    return null;
  }
});

/** How much of the quota is used, as a bar. */
async function getUsage() {
  const { usage, quota } = (await getEstimate()) ?? {};
  if (!Number.isFinite(usage) || !(quota > 0)) return NO_SUPPORT;

  return {
    fraction: usage / quota,
    text: `${formatBytes(usage)} of ${formatBytes(quota)}`,
    warn: usage / quota > 0.8,
  };
}

async function getPersisted() {
  try {
    const persisted = await navigator.storage?.persisted?.();
    return persisted ?? NO_SUPPORT;
  } catch {
    return NO_SUPPORT;
  }
}

// (Reading these can throw when a browser blocks storage entirely; flag()
// counts that as "No Support".)
const data = [
  {
    name: 'Usage',
    value: getUsage,
    variant: 'auto',
    display: 'meter',
    keywords: ['Quota'],
    snapshot: false,
  },
  chip({ name: 'Persistent', value: getPersisted, variant: 'auto' }),
  flag('localStorage', () => window.localStorage),
  flag('sessionStorage', () => window.sessionStorage),
  flag('IndexedDB', () => window.indexedDB),
  flag('Cache Storage', () => window.caches),
  flag('Origin Private File System', () => navigator.storage?.getDirectory),
  flag('File System Access', () => 'showOpenFilePicker' in window),
  flag('Cookie Store', () => 'cookieStore' in window),
];

const storagePanel = {
  title: 'Storage',
  summary:
    "How much room this site has and which storage APIs exist. Browsers may round or blur quotas so they can't be used to identify you.",
  icon: <i className="icon mr-2 ion-md-folder" />,
  data,
};

export default storagePanel;
