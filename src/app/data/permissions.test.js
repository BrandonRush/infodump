import { afterEach, describe, expect, it, vi } from 'vitest';

import permissionsPanel from './permissions';

const row = name => permissionsPanel.data.find(item => item.name === name);

/** Puts something on `navigator` for a test, and takes it off afterwards. */
const given = {};
const provide = (name, value) => {
  Object.defineProperty(window.navigator, name, {
    configurable: true,
    value,
  });
  given[name] = true;
};

afterEach(() => {
  for (const name of Object.keys(given)) delete window.navigator[name];
  delete window.Notification;
  vi.restoreAllMocks();
});

const ASKABLE = [
  'geolocation',
  'notifications',
  'camera',
  'microphone',
  'midi',
  'persistent-storage',
];

describe('the permissions that can be asked for', () => {
  it('are the ones with a prompt, and only those', () => {
    const askable = permissionsPanel.data
      .filter(item => item.request)
      .map(item => item.name);
    expect(askable).toEqual(ASKABLE);

    for (const name of ASKABLE) {
      expect(typeof row(name).canRequest, name).toBe('function');
    }
    // Nothing to ask for, or no prompt to answer.
    for (const name of [
      'push',
      'clipboard-read',
      'clipboard-write',
      'accelerometer',
    ]) {
      expect(row(name).request, name).toBeUndefined();
    }
  });

  it('cannot be asked for by a browser that lacks the way to', () => {
    // (jsdom has none of them.)
    for (const name of ASKABLE) {
      expect(row(name).canRequest(), name).toBe(false);
    }
  });

  it('asks for the location, and does not wait forever for it', async () => {
    const getCurrentPosition = vi.fn(success => success({}));
    provide('geolocation', { getCurrentPosition });

    expect(row('geolocation').canRequest()).toBe(true);
    await row('geolocation').request();

    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(getCurrentPosition.mock.calls[0][2]).toMatchObject({
      timeout: 10000,
    });
  });

  it('is answered even when the location is refused', async () => {
    provide('geolocation', {
      getCurrentPosition: (success, failure) => failure({ code: 1 }),
    });
    await expect(row('geolocation').request()).resolves.toBeUndefined();
  });

  it('asks for notifications', async () => {
    const requestPermission = vi.fn(async () => 'denied');
    window.Notification = { requestPermission };

    expect(row('notifications').canRequest()).toBe(true);
    await row('notifications').request();
    expect(requestPermission).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['camera', { video: true }],
    ['microphone', { audio: true }],
  ])('asks for the %s, and lets go of it at once', async (name, wanted) => {
    const track = { stop: vi.fn() };
    const getUserMedia = vi.fn(async () => ({ getTracks: () => [track] }));
    provide('mediaDevices', { getUserMedia });

    expect(row(name).canRequest()).toBe(true);
    await row(name).request();

    expect(getUserMedia).toHaveBeenCalledWith(wanted);
    expect(track.stop).toHaveBeenCalledTimes(1);
  });

  it('is answered when the camera is refused, and nothing is left open', async () => {
    provide('mediaDevices', {
      getUserMedia: vi.fn(async () => {
        throw Object.assign(new Error('no'), { name: 'NotAllowedError' });
      }),
    });
    await expect(row('camera').request()).resolves.toBeUndefined();
  });

  it('asks for MIDI and for storage to be kept', async () => {
    const requestMIDIAccess = vi.fn(async () => ({}));
    const persist = vi.fn(async () => true);
    provide('requestMIDIAccess', requestMIDIAccess);
    provide('storage', { persist });

    await row('midi').request();
    await row('persistent-storage').request();

    expect(requestMIDIAccess).toHaveBeenCalledTimes(1);
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('only reads a permission to begin with; nothing is asked for until request is called', async () => {
    const getCurrentPosition = vi.fn();
    provide('geolocation', { getCurrentPosition });
    provide('permissions', { query: vi.fn(async () => ({ state: 'prompt' })) });

    await expect(row('geolocation').value()).resolves.toBe('prompt');
    expect(getCurrentPosition).not.toHaveBeenCalled();
  });
});

describe('the permissions that can be tried', () => {
  it('are the notifications, and only those', () => {
    const tryable = permissionsPanel.data
      .filter(item => item.test)
      .map(item => item.name);
    expect(tryable).toEqual(['notifications']);
  });

  it('shows a notification, and takes it away once it has been seen', async () => {
    vi.useFakeTimers();
    try {
      const close = vi.fn();
      const made = [];
      window.Notification = class {
        constructor(title, options) {
          made.push({ title, options });
          this.close = close;
        }
      };

      await row('notifications').test();

      expect(made).toEqual([
        { title: 'infodump', options: { body: 'Notifications work.' } },
      ]);
      expect(close).not.toHaveBeenCalled();
      vi.advanceTimersByTime(5000);
      expect(close).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('is quiet when the browser will not show one (some only do from a service worker)', async () => {
    window.Notification = class {
      constructor() {
        throw new TypeError('Illegal constructor');
      }
    };
    await expect(row('notifications').test()).resolves.toBeUndefined();
  });
});
