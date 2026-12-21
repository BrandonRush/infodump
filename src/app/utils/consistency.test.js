import { describe, expect, it, vi } from 'vitest';

import {
  canvasReadsBackTrue,
  hintsFitOs,
  isNative,
  languagesAgree,
  platformFitsOs,
  replacedFunctions,
  softwareRenderer,
  touchFitsDevice,
  zoneFitsClock,
  zoneFitsCountry,
  zoneOffsetMinutes,
} from './consistency';

describe('platformFitsOs', () => {
  it('agrees when the platform and the operating system are the same family', () => {
    expect(platformFitsOs('MacIntel', 'macOS')).toBe(true);
    expect(platformFitsOs('Win32', 'Windows')).toBe(true);
    expect(platformFitsOs('Linux x86_64', 'Linux')).toBe(true);
    expect(platformFitsOs('iPhone', 'iOS')).toBe(true);
    // Apple's mobile systems and Mac OS are one family.
    expect(platformFitsOs('MacIntel', 'iOS')).toBe(true);
  });

  it('lets an Android phone say it is Linux', () => {
    expect(platformFitsOs('Linux armv8l', 'Android')).toBe(true);
  });

  it('disagrees when a User-Agent has been changed to another system', () => {
    expect(platformFitsOs('MacIntel', 'Windows')).toBe(false);
    expect(platformFitsOs('Win32', 'macOS')).toBe(false);
    expect(platformFitsOs('Linux x86_64', 'Windows')).toBe(false);
  });

  it('cannot tell when either does not say', () => {
    expect(platformFitsOs('', 'macOS')).toBeUndefined();
    expect(platformFitsOs('MacIntel', undefined)).toBeUndefined();
    expect(platformFitsOs('PlayStation 4', 'PlayStation 4')).toBeUndefined();
  });
});

describe('hintsFitOs', () => {
  it('compares the operating system Client Hints give with the User-Agent’s', () => {
    expect(hintsFitOs('macOS', 'macOS')).toBe(true);
    expect(hintsFitOs('Windows', 'Windows')).toBe(true);
    expect(hintsFitOs('Android', 'Android')).toBe(true);
    expect(hintsFitOs('Windows', 'Linux')).toBe(false);
    // Android is not the same as the Linux it is built on.
    expect(hintsFitOs('Android', 'Linux')).toBe(false);
  });

  it('cannot tell when there is nothing to compare', () => {
    expect(hintsFitOs(undefined, 'macOS')).toBeUndefined();
    expect(hintsFitOs('macOS', '')).toBeUndefined();
  });
});

describe('touchFitsDevice', () => {
  it('wants a touch screen behind a phone’s or tablet’s User-Agent', () => {
    expect(touchFitsDevice('mobile', 5)).toBe(true);
    expect(touchFitsDevice('tablet', 10)).toBe(true);
    expect(touchFitsDevice('mobile', 0)).toBe(false);
    expect(touchFitsDevice('tablet', 0)).toBe(false);
  });

  it('lets a computer have one or not', () => {
    expect(touchFitsDevice('desktop', 0)).toBe(true);
    expect(touchFitsDevice('desktop', 10)).toBe(true);
  });

  it('cannot tell for a device it has no kind for', () => {
    expect(touchFitsDevice(undefined, 0)).toBeUndefined();
    expect(touchFitsDevice('', 3)).toBeUndefined();
  });
});

describe('time zones', () => {
  const winter = new Date('2024-01-15T12:00:00Z');
  const summer = new Date('2024-07-15T12:00:00Z');

  it('works out how far ahead of UTC a zone is, daylight saving and all', () => {
    expect(zoneOffsetMinutes('America/New_York', winter)).toBe(-300);
    expect(zoneOffsetMinutes('America/New_York', summer)).toBe(-240);
    expect(zoneOffsetMinutes('Asia/Kolkata', winter)).toBe(330);
    expect(zoneOffsetMinutes('Pacific/Chatham', winter)).toBe(13 * 60 + 45);
    expect(zoneOffsetMinutes('UTC', winter)).toBe(0);
  });

  it('says nothing for a name that is not a zone', () => {
    expect(zoneOffsetMinutes('Mars/Olympus', winter)).toBeUndefined();
  });

  it('fits the clock when both say the same', () => {
    const clock = offsetBehind => {
      const date = new Date(winter);
      date.getTimezoneOffset = () => offsetBehind;
      return date;
    };

    expect(zoneFitsClock('America/New_York', clock(300))).toBe(true);
    expect(zoneFitsClock('UTC', clock(0))).toBe(true);
    // A zone changed in one place and not the other.
    expect(zoneFitsClock('America/New_York', clock(0))).toBe(false);
    expect(zoneFitsClock('Mars/Olympus', clock(0))).toBeUndefined();
  });

  it('fits a country that uses it, whatever name it goes by', () => {
    expect(zoneFitsCountry('America/New_York', 'US')).toBe(true);
    expect(zoneFitsCountry('Europe/Berlin', 'DE')).toBe(true);
    expect(zoneFitsCountry('Asia/Kolkata', 'IN')).toBe(true);
    expect(zoneFitsCountry('Asia/Calcutta', 'IN')).toBe(true);
  });

  it('does not fit a country that does not, as when a VPN has moved you', () => {
    expect(zoneFitsCountry('Europe/Berlin', 'US')).toBe(false);
    expect(zoneFitsCountry('America/New_York', 'JP')).toBe(false);
  });

  it('cannot tell for a country it is not given', () => {
    expect(zoneFitsCountry('Europe/Berlin', undefined)).toBeUndefined();
    expect(zoneFitsCountry('Europe/Berlin', 'not a country')).toBeUndefined();
  });
});

describe('languagesAgree', () => {
  it('wants the language to be the first of the list', () => {
    expect(languagesAgree('en-US', ['en-US', 'en'])).toBe(true);
    expect(languagesAgree('fr-FR', ['en-US', 'en'])).toBe(false);
  });

  it('cannot tell without both', () => {
    expect(languagesAgree('', ['en'])).toBeUndefined();
    expect(languagesAgree('en', [])).toBeUndefined();
    expect(languagesAgree('en', undefined)).toBeUndefined();
  });
});

describe('softwareRenderer', () => {
  it('names the software that is doing the drawing', () => {
    expect(
      softwareRenderer(
        'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0)), SwiftShader driver)'
      )
    ).toBe('SwiftShader');
    expect(softwareRenderer('llvmpipe (LLVM 15.0.7, 256 bits)')).toBe(
      'llvmpipe'
    );
    expect(softwareRenderer('Microsoft Basic Render Driver')).toBe(
      'Microsoft Basic Render'
    );
  });

  it('has nothing to say about a real graphics card', () => {
    expect(
      softwareRenderer(
        'ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Max, Unspecified Version)'
      )
    ).toBeUndefined();
    expect(softwareRenderer(undefined)).toBeUndefined();
  });
});

describe('isNative', () => {
  it('knows the browser’s own functions from a script’s', () => {
    expect(isNative(Math.max)).toBe(true);
    expect(isNative(Date.prototype.getTimezoneOffset)).toBe(true);
    expect(isNative(() => 1)).toBe(false);
    expect(isNative(function plain() {})).toBe(false);
    expect(isNative(undefined)).toBe(false);
    expect(isNative('function () { [native code] }')).toBe(false);
  });
});

describe('replacedFunctions', () => {
  it('lists the ones that have been swapped, and skips what is not there', () => {
    expect(
      replacedFunctions([
        ['max', () => Math.max],
        ['fake', () => () => 1],
        ['missing', () => undefined],
        [
          'throws',
          () => {
            throw new Error('no such thing');
          },
        ],
      ])
    ).toEqual(['fake']);
  });

  it('finds none when nothing has been touched', () => {
    expect(replacedFunctions([['max', () => Math.max]])).toEqual([]);
  });
});

describe('canvasReadsBackTrue', () => {
  const flat = [37, 117, 201, 255];
  const contextReading = pixels => {
    const context = {
      canvas: {},
      fillRect: vi.fn(),
      getImageData: vi.fn((x, y, w, h) => ({
        data:
          pixels ?? new Uint8ClampedArray(w * h * 4).map((_, i) => flat[i % 4]),
      })),
    };
    return context;
  };

  it('is true when the color comes back as it went in', () => {
    const context = contextReading();
    expect(canvasReadsBackTrue(() => context)).toBe(true);
    expect(context.fillRect).toHaveBeenCalled();
    expect(context.fillStyle).toBe('rgb(37, 117, 201)');
  });

  it('is false when one value in one pixel is a little off (noise added to hide the fingerprint)', () => {
    const data = new Uint8ClampedArray(8 * 8 * 4).map((_, i) => flat[i % 4]);
    data[100] += 1;
    expect(canvasReadsBackTrue(() => contextReading(data))).toBe(false);
  });

  it('cannot tell when there is no canvas, or reading it throws', () => {
    expect(canvasReadsBackTrue(() => null)).toBeUndefined();
    expect(
      canvasReadsBackTrue(() => ({
        canvas: {},
        fillRect: () => {},
        getImageData: () => {
          throw new Error('blocked');
        },
      }))
    ).toBeUndefined();
  });
});
