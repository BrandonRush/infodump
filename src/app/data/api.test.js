import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { UNREACHABLE } from '../utils/format';
import {
  forgetTrace,
  getClockOffset,
  getCountryCode,
  getDataCenter,
  getIP,
  getSni,
  orUnreachable,
} from './api';

const ECH = 'https://cloudflare-ech.com/cdn-cgi/trace';
const WWW = 'https://www.cloudflare.com/cdn-cgi/trace';
const IPIFY = 'https://api.ipify.org?format=json';

const trace = ({ ip = '203.0.113.7', loc = 'NZ', sni = 'plaintext' } = {}) =>
  `fl=1\nip=${ip}\nts=1798293584.000\nuag=A=B/1.0\ncolo=AKL\nsni=${sni}\nloc=${loc}\n`;

/** Answers each address with its own function; any other can't be reached. */
const answer = answers =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, options) => {
      if (!answers[url]) throw new TypeError('Failed to fetch');
      return answers[url](options);
    })
  );
const asked = () => vi.mocked(fetch).mock.calls.map(([url]) => url);
const say = text => () => new Response(text, { status: 200 });

beforeEach(() => {
  forgetTrace();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  forgetTrace();
});

describe('the trace', () => {
  it('is asked for once, however many rows want something from it', async () => {
    answer({ [ECH]: say(trace()), [WWW]: say(trace({ loc: 'AU' })) });

    await expect(
      Promise.all([getIP(), getCountryCode(), getDataCenter()])
    ).resolves.toEqual(['203.0.113.7', 'NZ', 'AKL']);
    expect(asked()).toEqual([ECH]);
  });

  it('comes from the second address when the first is blocked', async () => {
    answer({ [WWW]: say(trace({ loc: 'AU' })) });

    await expect(getCountryCode()).resolves.toBe('AU');
    expect(asked()).toEqual([ECH, WWW]);
  });

  it('is not taken from an answer that isn’t one', async () => {
    // A blocker's empty stand-in, a sign-in page, and an error.
    for (const impostor of [
      say(''),
      say('<!doctype html><a href="/?ip=1">Sign in</a>'),
      () => new Response(trace({ loc: 'US' }), { status: 503 }),
    ]) {
      forgetTrace();
      answer({ [ECH]: impostor, [WWW]: say(trace({ loc: 'AU' })) });
      await expect(getCountryCode()).resolves.toBe('AU');
    }
  });

  it('does not wait forever for an address that never answers', async () => {
    vi.useFakeTimers();
    try {
      answer({
        [ECH]: ({ signal }) =>
          new Promise((resolve, reject) => {
            signal.addEventListener('abort', () => reject(signal.reason));
          }),
        [WWW]: say(trace({ loc: 'AU' })),
      });
      const country = getCountryCode();
      await vi.advanceTimersByTimeAsync(5000);
      await expect(country).resolves.toBe('AU');
      // Nothing is left ticking for the one that did answer.
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('is asked for again after it could not be had', async () => {
    answer({});
    await expect(getCountryCode()).resolves.toBeUndefined();

    answer({ [ECH]: say(trace()) });
    await expect(getCountryCode()).resolves.toBe('NZ');
  });
});

describe('whether the site’s name was encrypted', () => {
  it('is what the address that can encrypt it says', async () => {
    answer({ [ECH]: say(trace({ sni: 'encrypted' })) });
    await expect(getSni()).resolves.toBe('encrypted');
  });

  it('is not known from the one that never does', async () => {
    answer({ [WWW]: say(trace({ sni: 'plaintext' })) });
    await expect(getSni()).resolves.toBeUndefined();
  });
});

describe('how far apart the clocks are', () => {
  const SECOND = 1798293584000; // the trace's `ts`, in milliseconds

  /** Stops this device's clock at `sent` ms into that second; `wait` moves it on. */
  const clock = sent => {
    let now = SECOND + sent;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    return { wait: ms => (now += ms) };
  };

  it('is a range: any part of the second, and any part of the wait', async () => {
    const { wait } = clock(300);
    answer({ [ECH]: () => (wait(80), say(trace())()) });

    await expect(getClockOffset()).resolves.toEqual({ least: -700, most: 380 });
  });

  it('is no wider for the time an address that failed took', async () => {
    const { wait } = clock(-3000);
    answer({
      [ECH]: () => {
        wait(3300);
        throw new TypeError('Failed to fetch');
      },
      [WWW]: () => (wait(80), say(trace())()),
    });

    await expect(getClockOffset()).resolves.toEqual({ least: -700, most: 380 });
  });

  it('is not known from an answer without a time', async () => {
    for (const ts of ['', 'ts=\n', 'ts=soon\n', 'ts=0\n', 'ts=Infinity\n']) {
      forgetTrace();
      answer({ [ECH]: say(trace().replace(/ts=.*\n/, ts)) });
      await expect(getClockOffset(), ts).resolves.toBeUndefined();
    }
  });

  it('is not known when the clock was set back during the wait', async () => {
    const { wait } = clock(300);
    answer({ [ECH]: () => (wait(-60_000), say(trace())()) });

    await expect(getClockOffset()).resolves.toBeUndefined();
  });

  it('is not known when nothing answers', async () => {
    answer({});
    await expect(getClockOffset()).resolves.toBeUndefined();
  });
});

describe('the IP address', () => {
  it('has one more place to come from', async () => {
    answer({ [IPIFY]: say('{"ip":"198.51.100.9"}') });
    await expect(getIP()).resolves.toBe('198.51.100.9');
  });

  it('is nothing when that fails too', async () => {
    answer({});
    await expect(getIP()).resolves.toBeUndefined();
  });
});

describe('orUnreachable', () => {
  it('reads the row when Cloudflare answered', async () => {
    answer({ [ECH]: say(trace()) });
    await expect(orUnreachable(getCountryCode)()).resolves.toBe('NZ');
    // A field it left out is still just not known.
    await expect(orUnreachable(async () => undefined)()).resolves.toBe(
      undefined
    );
  });

  it('says so when it didn’t, having tried each address once for all the rows', async () => {
    answer({});
    const read = vi.fn();
    const rows = [orUnreachable(read), orUnreachable(read)];

    await expect(Promise.all(rows.map(row => row()))).resolves.toEqual([
      UNREACHABLE,
      UNREACHABLE,
    ]);
    expect(read).not.toHaveBeenCalled();
    expect(asked()).toEqual([ECH, WWW]);
  });
});
