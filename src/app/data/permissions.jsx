import { NO_SUPPORT } from '../utils/format';
import { chip } from './flags';
import { onEvent } from './live';

/**
 * What the visitor has already decided for this site ('granted', 'denied' or
 * 'prompt'). Reading a permission never asks for it; asking is `request`
 * below, and only happens when someone presses a chip that says "Ask".
 */
async function queryPermission(descriptor) {
  try {
    const status = await window.navigator.permissions?.query(descriptor);
    return status?.state ?? NO_SUPPORT;
  } catch {
    // Browsers throw for permission names they don't know.
    return NO_SUPPORT;
  }
}

const { navigator } = window;
const stopStream = stream => stream.getTracks().forEach(track => track.stop());

// What it takes to make the browser ask. The answer isn't used (a camera or a
// location is never read, only asked for), and anything that was opened is
// closed again straight away. `can` says whether this browser could ask.
const REQUESTS = {
  geolocation: {
    can: () => Boolean(navigator.geolocation),
    ask: () =>
      new Promise(resolve => {
        navigator.geolocation.getCurrentPosition(resolve, resolve, {
          timeout: 10000,
        });
      }),
  },
  notifications: {
    can: () => typeof window.Notification?.requestPermission === 'function',
    ask: () => window.Notification.requestPermission(),
  },
  camera: {
    can: () => Boolean(navigator.mediaDevices?.getUserMedia),
    ask: async () =>
      stopStream(await navigator.mediaDevices.getUserMedia({ video: true })),
  },
  microphone: {
    can: () => Boolean(navigator.mediaDevices?.getUserMedia),
    ask: async () =>
      stopStream(await navigator.mediaDevices.getUserMedia({ audio: true })),
  },
  midi: {
    can: () => typeof navigator.requestMIDIAccess === 'function',
    ask: () => navigator.requestMIDIAccess(),
  },
  'persistent-storage': {
    can: () => typeof navigator.storage?.persist === 'function',
    ask: () => navigator.storage.persist(),
  },
};

// What it takes to try one out once it has been allowed (only notifications
// have one: the permission does nothing you could see otherwise).
const TESTS = {
  notifications: () => {
    const note = new window.Notification('infodump', {
      body: 'Notifications work.',
    });
    // It has been seen by then; don't leave it in the way.
    setTimeout(() => note.close(), 5000);
  },
};

// The browser keeps a permission up to date, so a site's permission changed
// from the address bar or the settings shows up here as it happens. A
// permission that can be asked for gets a `request`, which its chip turns into
// a button while it is still waiting to be asked, and a `canRequest` to say
// whether this browser could ask at all.
const permission = (name, label = name, extra = {}) => {
  const asking = REQUESTS[name];

  return chip({
    name: label,
    value: () => queryPermission({ name, ...extra }),
    variant: 'auto',
    live: [
      onEvent(
        () => window.navigator.permissions?.query({ name, ...extra }),
        'change'
      ),
    ],
    ...(TESTS[name] && {
      test: async () => {
        try {
          await TESTS[name]();
        } catch {
          // Some browsers only show notifications from a service worker.
        }
      },
    }),
    ...(asking && {
      canRequest: asking.can,
      request: async () => {
        try {
          await asking.ask();
        } catch {
          // Saying no is an answer too; the chip shows what it was.
        }
      },
    }),
  });
};

const data = [
  permission('geolocation'),
  permission('notifications'),
  permission('push', 'push', { userVisibleOnly: true }),
  permission('camera'),
  permission('microphone'),
  permission('midi'),
  permission('clipboard-read'),
  permission('clipboard-write'),
  permission('persistent-storage'),
  permission('screen-wake-lock'),
  permission('accelerometer'),
  permission('background-sync'),
];

const permissionsPanel = {
  title: 'Permissions',
  summary:
    'What this site is currently allowed to do. These are only read; a prompt appears only if you press one marked Ask.',
  icon: <i className="icon mr-2 ion-md-key" />,
  data,
};

export default permissionsPanel;
