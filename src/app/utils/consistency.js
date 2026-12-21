// Values a browser reports that ought to agree with each other. When one has
// been changed (a spoofed User-Agent, a time zone set by an extension, a
// browser that adds noise to images) they stop agreeing, which a website can
// see as easily as this page can. Each check answers true (they agree), false
// (they don't) or undefined (there isn't enough to tell).

// Names for operating systems, brought to a few families so "macOS" from one
// place and "Mac OS" from another are the same thing.
function osFamily(name) {
  const text = String(name ?? '');
  if (/windows/i.test(text)) return 'windows';
  if (/android/i.test(text)) return 'android';
  if (/mac|ios|ipad|iphone/i.test(text)) return 'apple';
  if (/linux|chrome ?os|chromium os|cros/i.test(text)) return 'linux';
  return undefined;
}

// What `navigator.platform` can say: a Linux phone says "Linux armv8l", so an
// Android User-Agent goes with it.
function platformFamilies(platform) {
  const text = String(platform ?? '');
  if (/^win/i.test(text)) return ['windows'];
  if (/^(mac|iphone|ipad|ipod)/i.test(text)) return ['apple'];
  if (/linux|x11|cros/i.test(text)) return ['linux', 'android'];
  return undefined;
}

/** Whether `navigator.platform` fits the operating system the User-Agent names. */
export function platformFitsOs(platform, osName) {
  const families = platformFamilies(platform);
  const family = osFamily(osName);
  if (!families || !family) return undefined;
  return families.includes(family);
}

/** Whether the operating system in Client Hints is the one the User-Agent names. */
export function hintsFitOs(hintsPlatform, osName) {
  const hinted = osFamily(hintsPlatform);
  const named = osFamily(osName);
  if (!hinted || !named) return undefined;
  return hinted === named;
}

/** A phone or tablet User-Agent should go with a screen that can be touched. */
export function touchFitsDevice(deviceType, touchPoints) {
  if (!deviceType) return undefined;
  if (deviceType === 'mobile' || deviceType === 'tablet') {
    return touchPoints > 0;
  }
  // Plenty of laptops have a touch screen, so a computer can be either.
  return true;
}

/** How far ahead of UTC a time zone is at `date`, in minutes, or undefined for a name that isn't one. */
export function zoneOffsetMinutes(timeZone, date = new Date()) {
  try {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', {
        timeZone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
        .formatToParts(date)
        .filter(part => part.type !== 'literal')
        .map(part => [part.type, Number(part.value)])
    );
    const asUtc = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour % 24,
      parts.minute,
      parts.second
    );
    const whole = Math.floor(date.getTime() / 1000) * 1000;
    return Math.round((asUtc - whole) / 60000);
  } catch {
    return undefined;
  }
}

/** Whether the time zone's name and the clock's offset (`getTimezoneOffset`) tell the same story. */
export function zoneFitsClock(timeZone, date = new Date()) {
  const offset = zoneOffsetMinutes(timeZone, date);
  if (offset === undefined) return undefined;
  // `getTimezoneOffset` counts minutes *behind* UTC.
  return offset === -date.getTimezoneOffset();
}

const canonicalZone = name =>
  new Intl.DateTimeFormat('en-US', { timeZone: name }).resolvedOptions()
    .timeZone;

/**
 * Whether the time zone is one that is used in the country (a two-letter
 * code). A VPN puts you in another country while your computer keeps its own
 * clock. Browsers that can't list a country's zones give undefined.
 */
export function zoneFitsCountry(timeZone, countryCode) {
  try {
    const locale = new Intl.Locale(`und-${countryCode}`);
    const zones = locale.getTimeZones?.() ?? locale.timeZones;
    if (!zones?.length) return undefined;

    // Zones have more than one name (Asia/Calcutta, Asia/Kolkata).
    const mine = canonicalZone(timeZone);
    return zones.some(zone => {
      try {
        return canonicalZone(zone) === mine;
      } catch {
        return false;
      }
    });
  } catch {
    return undefined;
  }
}

/** Whether the preferred language is the first of the list of them. */
export function languagesAgree(language, languages) {
  if (!language || !languages?.length) return undefined;
  return languages[0] === language;
}

const SOFTWARE_RENDERER =
  /swiftshader|llvmpipe|softpipe|lavapipe|microsoft basic render|software/i;

/** The software renderer's name when the GPU is really the processor drawing, else undefined. */
export const softwareRenderer = renderer =>
  typeof renderer === 'string'
    ? SOFTWARE_RENDERER.exec(renderer)?.[0]
    : undefined;

/** Whether a function is the browser's own and not a script's stand-in for it. */
export const isNative = fn =>
  typeof fn === 'function' &&
  /\{\s*\[native code\]\s*\}\s*$/.test(Function.prototype.toString.call(fn));

/**
 * The names of the functions (out of `checks`, as `[name, () => function]`)
 * that have been replaced; a function this browser doesn't have is skipped.
 */
export function replacedFunctions(checks) {
  const replaced = [];
  for (const [name, get] of checks) {
    let fn;
    try {
      fn = get();
    } catch {
      continue;
    }
    if (fn !== undefined && !isNative(fn)) replaced.push(name);
  }
  return replaced;
}

const FLAT = [37, 117, 201, 255];

/**
 * Draws one flat color and reads it back. Any difference means something
 * between the drawing and the reading changed it, which is how browsers that
 * disguise a canvas fingerprint do it.
 */
export function canvasReadsBackTrue(
  makeContext = () =>
    document.createElement('canvas').getContext?.('2d', {
      willReadFrequently: true,
    })
) {
  try {
    const context = makeContext();
    if (!context) return undefined;

    const size = 8;
    context.canvas.width = size;
    context.canvas.height = size;
    context.fillStyle = `rgb(${FLAT[0]}, ${FLAT[1]}, ${FLAT[2]})`;
    context.fillRect(0, 0, size, size);

    const { data } = context.getImageData(0, 0, size, size);
    for (let i = 0; i < data.length; i += 4) {
      if (FLAT.some((expected, channel) => data[i + channel] !== expected)) {
        return false;
      }
    }
    return true;
  } catch {
    return undefined;
  }
}
