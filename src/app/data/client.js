import Bowser from 'bowser';

let parsed;

/**
 * Bowser's parse of the (since 2022, deliberately coarse) User-Agent string.
 * Parsed again if the string has changed, as it does when device emulation is
 * switched on in the developer tools.
 */
export function getParser() {
  const { userAgent } = window.navigator;
  if (parsed?.userAgent !== userAgent) {
    parsed = { userAgent, parser: Bowser.getParser(userAgent) };
  }
  return parsed.parser;
}

/** Wraps `fn` so that it runs at most once; later calls return the first result. */
export function once(fn) {
  let called = false;
  let result;
  return () => {
    if (!called) {
      called = true;
      result = fn();
    }
    return result;
  };
}

const forgetters = new Set();

/** Runs `forget` whenever the readings are refreshed (see forgetReadings). */
export function onRefresh(forget) {
  forgetters.add(forget);
}

/** Drops everything remembered by onceUntilRefresh (and anything else registered with onRefresh). */
export function forgetReadings() {
  forgetters.forEach(forget => forget());
}

/**
 * Like once(), for things that can change during a visit (storage used, devices
 * plugged in, the user agent under emulation): the next refresh makes it run
 * again. Use plain once() for what can't change, or is expensive to measure.
 * The function it returns has a `forget()` to drop the remembered result.
 */
export function onceUntilRefresh(fn) {
  let called = false;
  let result;
  const forget = () => {
    called = false;
    result = undefined;
  };
  onRefresh(forget);

  const read = () => {
    if (!called) {
      called = true;
      result = fn();
    }
    return result;
  };
  // Also lets one reading be dropped without a refresh of everything, for
  // when something tells us just that thing has changed (see data/live.js).
  read.forget = forget;
  return read;
}

/** Evaluates a media query, or returns null where matchMedia is unavailable. */
export function matches(query) {
  return typeof window.matchMedia === 'function'
    ? window.matchMedia(query).matches
    : null;
}

/**
 * The first of `values` that media feature `feature` currently has, or
 * undefined if none do (which is also what a browser that doesn't know the
 * feature looks like).
 */
export function pickMedia(feature, values) {
  return values.find(value => matches(`(${feature}: ${value})`));
}

/** Every one of `values` that media feature `feature` currently has. */
export function listMedia(feature, values) {
  const found = values.filter(value => matches(`(${feature}: ${value})`));
  return found.length ? found : undefined;
}

/** CSS.supports, or false where it doesn't exist. */
export function cssSupports(...args) {
  return typeof CSS !== 'undefined' && typeof CSS.supports === 'function'
    ? CSS.supports(...args)
    : false;
}

const HIGH_ENTROPY_HINTS = [
  'architecture',
  'bitness',
  'model',
  'platformVersion',
  'fullVersionList',
  'wow64',
];

/**
 * The detail that browsers no longer put in the User-Agent string: architecture,
 * real OS version, device model, and so on. Only Chromium browsers expose it
 * (User-Agent Client Hints); resolves to null elsewhere.
 */
export const getClientHints = onceUntilRefresh(async () => {
  const uaData = window.navigator.userAgentData;
  if (!uaData?.getHighEntropyValues) return null;

  try {
    return await uaData.getHighEntropyValues(HIGH_ENTROPY_HINTS);
  } catch (error) {
    console.error(error);
    return null;
  }
});
