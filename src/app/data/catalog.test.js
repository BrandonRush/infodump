import { describe, expect, it } from 'vitest';

import { DISPLAYS } from '../components/Displays';
import { NO_SUPPORT } from '../utils/format';
import panels from './index';

// What a row's `display` may be: `chip` (see PanelRows) or one of the
// Displays components.
const KNOWN_DISPLAYS = new Set(['chip', ...Object.keys(DISPLAYS)]);

const rows = panels.flatMap(panel =>
  panel.data.map(row => ({ panel: panel.title, ...row }))
);

describe('the data', () => {
  it('only asks for displays that exist', () => {
    const unknown = rows.filter(
      row => row.display && !KNOWN_DISPLAYS.has(row.display)
    );
    expect(unknown).toEqual([]);
  });

  it('gives each row in a panel its own name (names are React keys)', () => {
    for (const panel of panels) {
      const names = panel.data.map(row => row.name);
      expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
    }
  });

  it('only gives chips to rows that are a yes or a no', () => {
    // A chip shows an icon, so it needs a value to put one on; a `fetch`
    // row would wait for a button there is no room for.
    for (const row of rows.filter(item => item.display === 'chip')) {
      expect(row.variant, `${row.panel}: ${row.name}`).not.toBe('fetch');
      expect(typeof row.value, `${row.panel}: ${row.name}`).toBe('function');
    }
  });

  it('keeps the words a combined row replaced searchable', () => {
    const find = name => rows.find(row => row.name === name);

    expect(find('Usage').keywords).toContain('Quota');
    expect(find('JS Heap').keywords).toContain('JS Heap Used');
    expect(find('Battery').keywords).toContain('Charging');
    expect(find('Screen & Window').keywords).toContain('Viewport');
    expect(find('Load Timeline').keywords).toContain('DNS Lookup');
  });

  it('has a real weight on rows that draw more than a line', () => {
    for (const row of rows.filter(item =>
      ['timeline', 'sizes'].includes(item.display)
    )) {
      expect(row.weight, row.name).toBeGreaterThan(3);
    }
  });

  it('only gives the richer displays rows that can feed them', () => {
    const find = name => rows.find(row => row.name === name);

    // The user agent is just text, whatever its parts are.
    expect(find('userAgent').display).toBeUndefined();
    expect(find('GPU').display).toBe('gpu');
    expect(find('Fingerprint').display).toBe('hash');
    expect(find('Check a Font').display).toBe('font-check');
    for (const name of ['userAgent', 'GPU', 'Fingerprint', 'Check a Font']) {
      expect(typeof find(name).value, name).toBe('function');
    }
  });
});

describe('the rows that took the place of others', () => {
  const find = name => rows.find(row => row.name === name);

  it('still answer to what the others were called', () => {
    expect(find('Browser').keywords).toEqual(
      expect.arrayContaining(['Version', 'Engine'])
    );
    expect(find('Brands').keywords).toContain('Full Version List');
    expect(find('Operating System').keywords).toEqual(
      expect.arrayContaining(['Version', 'Architecture'])
    );
    expect(find('languages').keywords).toEqual(
      expect.arrayContaining(['language', 'Locale'])
    );
    expect(find('Native Resolution').keywords).toContain('devicePixelRatio');
    expect(find('Color').keywords).toEqual(
      expect.arrayContaining(['colorDepth', 'colorGamut', 'HDR'])
    );
    expect(find('Transport').keywords).toEqual(
      expect.arrayContaining(['HTTP Version', 'TLS Version', 'Key Exchange'])
    );
    expect(find('Connection').keywords).toEqual(
      expect.arrayContaining(['effectiveType', 'downlink', 'rtt', 'saveData'])
    );
    expect(find('Fonts Found').keywords).toContain('Fonts Checked');
  });

  it('are not there under the old names', () => {
    for (const gone of [
      'Version',
      'Engine',
      'Full Version List',
      'Version Name',
      'Architecture',
      'language',
      'Locale',
      'devicePixelRatio',
      'colorDepth',
      'colorGamut',
      'HDR',
      'HTTP Version',
      'TLS Version',
      'Key Exchange',
      'effectiveType',
      'downlink',
      'rtt',
      'saveData',
      'Fonts Checked',
      'Touch Test',
    ]) {
      expect(find(gone), gone).toBeUndefined();
    }
  });

  it('draw with the displays made for them', () => {
    const displays = {
      Transport: 'transport',
      Connection: 'signal',
      'Native Resolution': 'pixels',
      Color: 'color',
      Orientation: 'orientation',
      'Display Mode': 'segments',
      hardwareConcurrency: 'cores',
      Type: 'glyph',
      deviceMemory: 'meter',
      'Keyboard Layout': 'keyboard-layout',
      'Negotiated Protocol': 'same-as',
      'Fonts Found': 'meter',
      WebRTC: 'test-webrtc',
    };
    for (const [name, display] of Object.entries(displays)) {
      expect(find(name).display, name).toBe(display);
    }
  });

  it('say how much they keep: a line of history under the rows that keep changing', () => {
    for (const name of ['Refresh Rate', 'JS Heap', 'Connection', 'Battery']) {
      const { history } = find(name);
      expect(history.label, name).toBeTruthy();
      expect(typeof history.sample, name).toBe('function');
      expect(typeof history.format, name).toBe('function');
    }
  });
});

describe('live rows', () => {
  const live = rows.filter(row => row.live);

  it('cover the rows that can change on their own', () => {
    const names = live.map(row => row.name);
    for (const name of [
      'colorScheme',
      'reducedMotion',
      'onLine',
      'Connection',
      'IP Address',
      'Battery',
      'Camera',
      'languages',
      'Screen & Window',
      'geolocation',
    ]) {
      expect(names, name).toContain(name);
    }
  });

  it('list things to listen for, as functions', () => {
    for (const row of live) {
      expect(Array.isArray(row.live), row.name).toBe(true);
      expect(row.live.length, row.name).toBeGreaterThan(0);
      for (const listen of row.live) {
        expect(typeof listen, row.name).toBe('function');
      }
    }
  });

  it('are rows that read their value again, not a fixed one', () => {
    // A value read once, when the file loads, could never change.
    for (const row of live) {
      expect(typeof row.value, `${row.panel}: ${row.name}`).toBe('function');
    }
  });
});

describe('the hardware tests', () => {
  const panel = panels.find(item => item.title === 'Hardware Tests');
  const probes = panel.data;

  it('are nine controls, each drawn by a display that exists', () => {
    expect(probes.map(row => row.name)).toEqual([
      'Speaker Test',
      'Microphone Test',
      'Camera Test',
      'Voice Test',
      'Gamepad Test',
      'Keyboard Test',
      'Pointer Test',
      'Screen Test',
      'Motion Test',
    ]);
    for (const row of probes) {
      expect(DISPLAYS[row.display], row.name).toBeDefined();
    }
  });

  it('are not readings, so they are left out of a snapshot', () => {
    expect(panel.snapshot).toBe(false);
    for (const row of probes) {
      expect(row.snapshot, row.name).toBe(false);
    }
  });

  it('say "No Support" where this browser cannot do them, and otherwise hand over an object', () => {
    // (jsdom has no sound, speech, gamepads or camera.)
    for (const row of probes) {
      const value = row.value();
      expect(
        value === NO_SUPPORT || (typeof value === 'object' && value !== null),
        row.name
      ).toBe(true);
    }
    expect(probes.find(row => row.name === 'Gamepad Test').value()).toBe(
      NO_SUPPORT
    );
    // Any browser has a keyboard and a pointer.
    expect(probes.find(row => row.name === 'Pointer Test').value()).toEqual({});
    expect(probes.find(row => row.name === 'Screen Test').value()).toEqual({});
    expect(probes.find(row => row.name === 'Keyboard Test').value()).toEqual({
      layout: expect.any(Function),
    });
  });

  it('say how tall they are, so the columns balance', () => {
    for (const row of probes) {
      expect(row.weight, row.name).toBeGreaterThan(1.5);
    }
  });

  it('can be found by what they are for', () => {
    const keywords = name => probes.find(row => row.name === name).keywords;
    expect(keywords('Camera Test')).toContain('Webcam');
    expect(keywords('Microphone Test')).toContain('Mic');
    expect(keywords('Speaker Test')).toContain('Left');
  });
});

describe('what a snapshot leaves out', () => {
  const left = rows.filter(row => row.snapshot === false);

  it('is what changes every time it is read, and the controls', () => {
    const names = left.map(row => row.name);
    for (const name of [
      'Load Timeline',
      'Timer Resolution',
      'JS Heap',
      'Usage',
      'Battery',
      'Refresh Rate',
      'WebRTC',
      'Clock vs Cloudflare',
      'state',
      'outputLatency',
      'Check a Font',
      'Snapshot',
    ]) {
      expect(names, name).toContain(name);
    }
  });

  it('is nothing that tells you who you are', () => {
    const names = left.map(row => row.name);
    for (const name of ['IP Address', 'GPU', 'userAgent', 'Time Zone']) {
      expect(names, name).not.toContain(name);
    }
  });

  it('has a way to be written down for a value that is an object', () => {
    const sizes = rows.find(row => row.name === 'Screen & Window');
    const text = sizes.describe(sizes.value());
    expect(text).toMatch(/^Screen \d+ x \d+, available \d+ x \d+, window/);
    expect(text).not.toMatch(/left|top|\{/);
  });
});
