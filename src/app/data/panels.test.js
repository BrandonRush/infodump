import { Buffer } from 'node:buffer';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { NO_SUPPORT, SUPPORTED, UNREACHABLE } from '../utils/format';
import { forgetTrace } from './api';
import { forgetReadings } from './client';
import audioPanel from './audio';
import browserPanel from './browser';
import consistencyPanel from './consistency';
import displayPanel from './display';
import localePanel from './locale';
import mediaPanel from './media';
import networkPanel from './network';
import osPanel from './operatingsystem';
import preferencesPanel from './preferences';
import securityPanel from './security';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete window.navigator.mediaDevices;
  delete window.speechSynthesis;
  forgetReadings();
});

const rowOf = (panel, name) => panel.data.find(item => item.name === name);

// Pretend the browser matches exactly these media queries.
const matchOnly = (...queries) =>
  vi.stubGlobal('matchMedia', query => ({ matches: queries.includes(query) }));

describe('the Consistency panel', () => {
  const read = name => rowOf(consistencyPanel, name).value();

  it('is only chips, each saying yes, no or "can’t tell"', () => {
    expect(consistencyPanel.data.length).toBeGreaterThanOrEqual(10);
    for (const row of consistencyPanel.data) {
      expect(row.display, row.name).toBe('chip');
      expect(row.describe, row.name).toBeTypeOf('function');
    }
  });

  it('says what disagreed beside the cross, for a snapshot too', () => {
    vi.spyOn(window.navigator, 'platform', 'get').mockReturnValue('Win32');
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'
    );

    const answer = read('Platform fits User-Agent');
    expect(answer).toEqual({ value: false, note: 'Win32' });
    expect(
      rowOf(consistencyPanel, 'Platform fits User-Agent').describe(answer)
    ).toBe('false (Win32)');
  });

  it('ticks a platform that fits', () => {
    vi.spyOn(window.navigator, 'platform', 'get').mockReturnValue('MacIntel');
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'
    );
    expect(read('Platform fits User-Agent')).toBe(true);
  });

  it('cannot tell a platform it was not given', () => {
    vi.spyOn(window.navigator, 'platform', 'get').mockReturnValue('');
    expect(read('Platform fits User-Agent')).toBeUndefined();
  });

  it('has no opinion on Client Hints that a browser does not have', async () => {
    await expect(read('Client Hints fit User-Agent')).resolves.toBeUndefined();
  });

  it('checks the time zone against the clock', () => {
    expect(read('Time zone fits clock')).toBe(true);
  });

  it('checks the languages the browser gives', () => {
    expect(read('Languages agree')).toBe(true);

    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['fr-FR']);
    expect(read('Languages agree')).toBe(false);
  });

  it('knows an automated browser by what it says', () => {
    expect(read('Not automated')).toBe(true);

    Object.defineProperty(window.navigator, 'webdriver', {
      configurable: true,
      value: true,
    });
    try {
      expect(read('Not automated')).toEqual({
        value: false,
        note: 'webdriver',
      });
    } finally {
      delete window.navigator.webdriver;
    }
  });

  it('knows a headless one by its name', () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/149.0.0.0 Safari/537.36'
    );
    expect(read('Not automated')).toEqual({ value: false, note: 'headless' });
  });

  it('names the functions that are not the browser’s own', () => {
    // (jsdom’s are written in JavaScript, and the test setup replaces
    // toDataURL, so what it finds here is those; a real browser finds none.)
    const before = read('Browser functions untouched');
    expect(before.value).toBe(false);
    expect(before.note).not.toContain('getTimezoneOffset');

    const original = Date.prototype.getTimezoneOffset;
    Date.prototype.getTimezoneOffset = () => 0;
    try {
      expect(read('Browser functions untouched').note).toContain(
        'getTimezoneOffset'
      );
    } finally {
      Date.prototype.getTimezoneOffset = original;
    }
  });

  it('cannot read a canvas where there is none', () => {
    // jsdom has none, and a missing canvas is not tampering.
    expect(read('Canvas untouched')).toBeUndefined();
  });

  it('cannot tell about a graphics card it cannot find', () => {
    expect(read('Hardware GPU')).toBeUndefined();
  });

  it('checks the time zone against the IP country only when it is known', () => {
    const row = rowOf(consistencyPanel, 'Time zone fits IP country');
    expect(row.variant).toBe('auto');
    expect(row.live).toHaveLength(1);
  });
});

const stubNavigator = values => {
  for (const [name, value] of Object.entries(values)) {
    vi.spyOn(window.navigator, name, 'get').mockReturnValue(value);
  }
};

const FIREFOX_ON_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:150.0) Gecko/20100101 Firefox/150.0';

describe('the Operating System row', () => {
  const read = userAgent => {
    stubNavigator({ userAgent });
    return rowOf(osPanel, 'Operating System').value();
  };

  it('does not pass off the macOS version Firefox always gives as the real one', async () => {
    await expect(read(FIREFOX_ON_MAC)).resolves.toBe(
      'macOS 10.15 (frozen by the browser)'
    );
  });

  it('says the same of the one Chrome and Safari give', async () => {
    await expect(
      read(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'
      )
    ).resolves.toBe('macOS 10.15.7 (frozen by the browser)');
  });

  it('believes any other version', async () => {
    await expect(
      read(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.14; rv:78.0) Gecko/20100101 Firefox/78.0'
      )
    ).resolves.toBe('macOS 10.14 (Mojave)');
  });
});

describe('the Clock vs Cloudflare row', () => {
  const row = rowOf(localePanel, 'Clock vs Cloudflare');
  const TS = 1798293584; // Cloudflare's time: whole seconds, the rest cut off

  // What the row says when, by this device's clock, the question left `sent`
  // ms after that second began and the answer took `took` ms to come.
  const read = (sent, took = 0, ts = `ts=${TS}.000`) => {
    let now = TS * 1000 + sent;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        now += took;
        return new Response(`ip=203.0.113.7\n${ts}\n`, { status: 200 });
      })
    );
    forgetTrace();
    return row.value();
  };

  afterEach(() => forgetTrace());

  it('is in sync for a right clock, whenever in the second it asks', async () => {
    for (const sent of [-20, 0, 5, 250, 475, 700, 925, 979]) {
      await expect(read(sent, 40), sent).resolves.toBe('In sync');
    }
  });

  it('says roughly how far ahead or behind a wrong one is', async () => {
    // Early and late in the second, for a clock five seconds out.
    await expect(read(5005, 40)).resolves.toBe('About 5 s ahead');
    await expect(read(5925, 40)).resolves.toBe('About 5 s ahead');
    await expect(read(-4995, 40)).resolves.toBe('About 5 s behind');
    await expect(read(-4075, 40)).resolves.toBe('About 5 s behind');
    await expect(read(3_600_500)).resolves.toBe('About 3600 s ahead');
  });

  it('calls a clock wrong only when it must be half a second out', async () => {
    await expect(read(1499)).resolves.toBe('In sync');
    await expect(read(1500)).resolves.toBe('About 1 s ahead');
    await expect(read(-499)).resolves.toBe('In sync');
    await expect(read(-500)).resolves.toBe('About 1 s behind');
  });

  it('claims no more than a slow answer can tell', async () => {
    // A right clock, however the wait was split between there and back.
    await expect(read(-4400, 4500)).resolves.toBe('Within 6 s');
    await expect(read(-1500, 4500)).resolves.toBe('Within 3 s');
    await expect(read(900, 4500)).resolves.toBe('Within 6 s');
    // From here on it could be two seconds out.
    await expect(read(0, 1999)).resolves.toBe('In sync');
    await expect(read(0, 2000)).resolves.toBe('Within 2 s');
    // One that is wrong for certain is still said to be.
    await expect(read(9000, 4500)).resolves.toBe('About 11 s ahead');
  });

  it('is not found when the answer has no time in it', async () => {
    await expect(read(500, 40, 'colo=AKL')).resolves.toBeUndefined();
    await expect(read(500, 40, 'ts=')).resolves.toBeUndefined();
  });

  it('says in its tooltip how far to trust it', async () => {
    expect(row.tip(await read(500, 40))).toMatch(/^Within a second or two/);
    expect(row.tip(await read(5500, 40))).toMatch(/a second or so off/);
    expect(row.tip(await read(-4500, 40))).toMatch(/a second or so off/);
    expect(row.tip(await read(-1500, 4500))).toMatch(/too slow/);
    expect(row.tip(UNREACHABLE)).toMatch(/blocker/);
    expect(row.tip(undefined)).toBeUndefined();
  });
});

describe('the appVersion row', () => {
  const row = rowOf(browserPanel, 'appVersion');

  it('is plain text, with a word on why, when Firefox shortens it', () => {
    stubNavigator({ userAgent: FIREFOX_ON_MAC, appVersion: '5.0 (Macintosh)' });
    expect(row.value()).toBe('5.0 (Macintosh)');
    expect(row.tip(row.value())).toMatch(/shortens/);
  });

  it('is held against the user agent in any other browser', () => {
    const userAgent =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36';
    stubNavigator({ userAgent, appVersion: '5.0 (Windows)' });
    expect(row.value()).toEqual({
      text: '5.0 (Windows)',
      other: userAgent.replace('Mozilla/', ''),
      otherName: 'userAgent',
    });
    expect(row.tip(row.value())).toBeUndefined();
  });
});

describe('the image format chips', () => {
  // The picture a chip asks the browser to decode.
  const pictureOf = async name => {
    let src;
    vi.stubGlobal(
      'Image',
      class {
        set src(value) {
          src = value;
          queueMicrotask(() => this.onload());
        }
      }
    );
    await expect(rowOf(mediaPanel, name).value()).resolves.toBe(SUPPORTED);
    return Buffer.from(src.split(',')[1], 'base64');
  };

  // A strict decoder turns down a file whose parts don't add up, which would
  // look like a browser that can't read the format.
  it('try an AVIF whose boxes end exactly where the file does', async () => {
    const file = await pictureOf('AVIF');
    const boxes = [];
    let at = 0;
    while (at + 8 <= file.length) {
      const size = file.readUInt32BE(at);
      boxes.push(file.toString('latin1', at + 4, at + 8));
      expect(size).toBeGreaterThanOrEqual(8);
      at += size;
    }

    expect(boxes).toEqual(['ftyp', 'meta', 'mdat']);
    expect(at).toBe(file.length);
  });

  it('try a WebP that is as long as it says', async () => {
    const file = await pictureOf('WebP');
    expect(file.toString('latin1', 0, 4)).toBe('RIFF');
    expect(file.readUInt32LE(4) + 8).toBe(file.length);
  });
});

describe('the Preferences chips', () => {
  const read = name => rowOf(preferencesPanel, name).value();

  it('tick when the system asks for it, and cross when it does not', () => {
    matchOnly(
      '(prefers-reduced-transparency: reduce)',
      '(forced-colors: none)'
    );

    expect(read('reducedTransparency')).toBe(true);
    expect(read('forcedColors')).toBe(false);
  });

  it('say which contrast is asked for', () => {
    matchOnly('(prefers-contrast: more)');
    expect(read('contrast')).toEqual({ value: true, note: 'more' });
    expect(rowOf(preferencesPanel, 'contrast').describe(read('contrast'))).toBe(
      'true (more)'
    );
  });

  it('cross a contrast of no preference', () => {
    matchOnly('(prefers-contrast: no-preference)');
    expect(read('contrast')).toBe(false);
  });

  it('say "No Support" for what the browser does not know', () => {
    matchOnly();
    expect(read('reducedTransparency')).toBe(NO_SUPPORT);
    expect(read('contrast')).toBe(NO_SUPPORT);
  });

  it('are chips, which can be live', () => {
    for (const name of [
      'reducedMotion',
      'contrast',
      'reducedTransparency',
      'reducedData',
      'forcedColors',
      'invertedColors',
    ]) {
      const row = rowOf(preferencesPanel, name);
      expect(row.display, name).toBe('chip');
      expect(row.live, name).toHaveLength(1);
    }
  });
});

describe('the Media device chips', () => {
  const stubDevices = devices =>
    Object.defineProperty(window.navigator, 'mediaDevices', {
      configurable: true,
      value: {
        enumerateDevices: vi.fn(async () => devices),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });
  const read = name => rowOf(mediaPanel, name).value();

  it('is "No Support" where the browser cannot list devices', async () => {
    await expect(read('Camera')).resolves.toBe(NO_SUPPORT);
  });

  it('crosses a device there is none of, and says so', async () => {
    stubDevices([{ kind: 'audioinput', label: '' }]);
    await expect(read('Camera')).resolves.toEqual({
      value: false,
      note: 'none',
    });
  });

  it('ticks one that is there but nameless (permission not given)', async () => {
    stubDevices([{ kind: 'videoinput', label: '' }]);
    await expect(read('Camera')).resolves.toBe(true);
  });

  it('counts the ones it has been allowed to see', async () => {
    stubDevices([
      { kind: 'audioinput', label: 'Built-in Microphone' },
      { kind: 'audioinput', label: 'USB Microphone' },
      { kind: 'videoinput', label: 'FaceTime' },
    ]);
    await expect(read('Microphone')).resolves.toEqual({ value: true, note: 2 });
    await expect(read('Camera')).resolves.toEqual({ value: true, note: 1 });
    await expect(read('Speakers')).resolves.toEqual({
      value: false,
      note: 'none',
    });
  });

  it('say how they read for a snapshot', () => {
    const row = rowOf(mediaPanel, 'Camera');
    expect(row.describe({ value: true, note: 2 })).toBe('true (2)');
    expect(row.describe({ value: false, note: 'none' })).toBe('false (none)');
  });
});

describe('Speech Voices', () => {
  // The voices are looked up once per visit, so each test starts the page again.
  const readWith = async synth => {
    vi.resetModules();
    if (synth) vi.stubGlobal('speechSynthesis', synth);
    const { default: fresh } = await import('./media');
    return rowOf(fresh, 'Speech Voices').value();
  };
  const synthWith = voices => ({
    getVoices: () => voices,
    addEventListener: vi.fn(),
  });

  it('is drawn as tags, and loaded on its own', () => {
    const row = rowOf(mediaPanel, 'Speech Voices');
    expect(row.display).toBe('tags');
    expect(row.variant).toBe('auto');
  });

  it('is "No Support" where there is no speech', async () => {
    await expect(readWith(null)).resolves.toBe(NO_SUPPORT);
  });

  it('is none where there are no voices to be had', async () => {
    vi.useFakeTimers();
    try {
      const found = readWith(synthWith([]));
      await vi.advanceTimersByTimeAsync(1600);
      await expect(found).resolves.toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('finds voices in a browser that has no way to say they have loaded', async () => {
    vi.useFakeTimers();
    try {
      let voices = [];
      const found = readWith({ getVoices: () => voices });
      await vi.advanceTimersByTimeAsync(500);
      voices = [{ lang: 'ja' }, { lang: 'ja' }];
      await vi.advanceTimersByTimeAsync(1100);
      await expect(found).resolves.toEqual([
        '2 voices',
        { label: 'ja', title: 'Japanese: 2 voices' },
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('counts the voices, then each language with its flag, its name and how many speak it', async () => {
    const found = await readWith(
      synthWith([
        { lang: 'en-US' },
        { lang: 'en-US' },
        { lang: 'en_GB' },
        { lang: 'fr-FR' },
        { lang: 'ja' },
      ])
    );

    expect(found).toEqual([
      '5 voices',
      { label: '🇬🇧 en-GB', title: 'British English: 1 voice' },
      { label: '🇺🇸 en-US', title: 'American English: 2 voices' },
      {
        label: '🇫🇷 fr-FR',
        title: expect.stringMatching(/^French.*: 1 voice$/),
      },
      // A language with no country has no flag.
      { label: 'ja', title: 'Japanese: 1 voice' },
    ]);
  });
});

describe('the tooltips on values', () => {
  const tip = (panel, name, ...args) => rowOf(panel, name).tip(...args);

  it('explain the coded words a row can have, and have nothing to say for any other', () => {
    expect(tip(localePanel, 'Hour Cycle', 'h23')).toMatch(/24-hour/);
    expect(tip(localePanel, 'Hour Cycle', 'h99')).toBeUndefined();
    expect(tip(audioPanel, 'state', 'suspended')).toMatch(/interact/);
    expect(tip(securityPanel, 'doNotTrack', '1')).toMatch(/not to track/);
    expect(tip(preferencesPanel, 'pointer', 'coarse')).toMatch(/finger/);
    expect(tip(preferencesPanel, 'any-pointer', ['fine', 'coarse'])).toMatch(
      /^fine: .*; coarse: /
    );
    expect(tip(networkPanel, 'type', 'wifi')).toBe('Connected over Wi-Fi.');
  });

  it('say what a tick or a cross means for that row', () => {
    expect(tip(securityPanel, 'Automation (webdriver)', true)).toMatch(
      /program is driving/
    );
    expect(tip(securityPanel, 'Automation (webdriver)', false)).toMatch(
      /Nothing says/
    );
    expect(tip(preferencesPanel, 'reducedMotion', true)).toMatch(
      /^Yes: .*animation/
    );
    expect(tip(preferencesPanel, 'forcedColors', false)).toMatch(/^No: /);
    expect(tip(networkPanel, 'onLine', false)).toMatch(/offline/);
  });

  it('are on every check, and say what the cross found', () => {
    for (const row of consistencyPanel.data) {
      expect(row.tip, row.name).toBeTypeOf('function');
    }
    const row = rowOf(consistencyPanel, 'Platform fits User-Agent');
    expect(row.tip(false, 'Win32')).toMatch(/\(Win32\)/);
    expect(row.tip(undefined)).toMatch(/Couldn’t be checked/);
  });

  it('name the languages, the calendar and how digits are written', () => {
    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['fr']);
    const [french] = rowOf(localePanel, 'languages').value();

    expect(french).toEqual({ label: 'fr', title: expect.any(String) });
    expect(tip(localePanel, 'Calendar', 'gregory')).toMatch(/Gregorian/);
    expect(tip(localePanel, 'Numbering System', 'latn')).toBe(
      'Digits are written 1234567890.'
    );
  });

  it('keep a language as plain text when it has no name to give', () => {
    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['zz-ZZ-x']);

    const [tag] = rowOf(localePanel, 'languages').value();
    expect(typeof tag === 'string' ? tag : tag.label).toBe('zz-ZZ-x');
  });

  it('say that the oldest values of the browser are kept for old websites', () => {
    for (const name of ['appName', 'appCodeName', 'product', 'productSub']) {
      expect(tip(browserPanel, name, 'x'), name).toMatch(/old websites/);
    }
  });

  it('say what the connection rating and the screen mode mean', () => {
    expect(tip(networkPanel, 'Connection', { effective: '4g' })).toMatch(
      /video calls/
    );
    expect(tip(networkPanel, 'Connection', NO_SUPPORT)).toBeUndefined();

    const mode = rowOf(displayPanel, 'Display Mode');
    vi.stubGlobal('matchMedia', query => ({
      matches: query === '(display-mode: standalone)',
    }));
    const { active, tips } = mode.value();
    expect(active).toBe('standalone');
    expect(tips.standalone).toMatch(/installed app/);
    expect(tips.browser).toMatch(/ordinary browser/);
  });

  it('say how many of a kind of device there are, and what the browser keeps back', () => {
    const camera = rowOf(mediaPanel, 'Camera');
    expect(camera.tip(true)).toMatch(/hidden/);
    expect(camera.tip(true, 2)).toBe('2 connected.');
    expect(camera.tip(false, 'none')).toBe('None is connected.');
    expect(camera.tip(undefined)).toBeUndefined();
  });

  it('name an automated browser’s Brands decoy, not just its version', async () => {
    vi.stubGlobal('navigator', {
      ...window.navigator,
      userAgentData: {
        brands: [
          { brand: 'Not)A;Brand', version: '8' },
          { brand: 'Chromium', version: '149' },
        ],
      },
    });
    const brands = await rowOf(browserPanel, 'Brands').value();

    expect(brands[0].title).toMatch(/made-up name/);
    expect(brands[1].title).toMatch(/Chromium 149\nThe open-source engine/);
  });
});
