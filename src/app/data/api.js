import { UNREACHABLE } from '../utils/format';
import { onRefresh } from './client';

// The site used to ask its own backend (api.infodump.io, no longer online) for
// the visitor's IP address and the User-Agent header the server received.
// Cloudflare's public trace endpoint reports both, allows cross-origin requests,
// and needs no key. If the endpoint changes, this is the only file to update.
//
// Every site on Cloudflare has one. These are asked in turn, until one answers:
// - cloudflare-ech.com takes Encrypted Client Hello, so it can say whether the
//   browser used it;
// - www.cloudflare.com doesn't, so what it says about that (always "plaintext")
//   means nothing. Blockers also know it better: EasyPrivacy stops the trace on
//   cloudflare.com and everything under it.
const TRACES = [
  { url: 'https://cloudflare-ech.com/cdn-cgi/trace', takesEch: true },
  { url: 'https://www.cloudflare.com/cdn-cgi/trace', takesEch: false },
];
const IP_FALLBACK_URL = 'https://api.ipify.org?format=json';

// A request can be dropped without a word, so none is waited on for longer.
const PATIENCE_MS = 5000;

/** The text at `url`, or an error if it doesn't come (in time, or at all). */
async function fetchText(url) {
  const giveUp = new AbortController();
  const timer = setTimeout(() => giveUp.abort(), PATIENCE_MS);
  try {
    const response = await fetch(url, {
      cache: 'no-store',
      signal: giveUp.signal,
    });
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

async function readTrace({ url, takesEch }) {
  const sent = Date.now();
  const text = await fetchText(url);
  const received = Date.now();
  const fields = Object.fromEntries(
    text
      .split('\n')
      .filter(line => line.includes('='))
      .map(line => {
        const separator = line.indexOf('=');
        return [line.slice(0, separator), line.slice(separator + 1)];
      })
  );
  // A blocker can answer with an empty page, and a Wi-Fi sign-in with its own.
  if (!fields.ip) throw new Error('The answer is not a trace');
  if (!takesEch) delete fields.sni;

  // When the request left and when the answer arrived, by the local clock.
  return { fields, sent, received };
}

async function fetchTrace() {
  for (const trace of TRACES) {
    try {
      return await readTrace(trace);
    } catch (error) {
      console.warn(`No trace from ${trace.url}:`, error);
    }
  }
  throw new Error('Cloudflare could not be reached');
}

let tracePromise;
// A refresh asks again: the address changes with a VPN, or another network.
onRefresh(() => forgetTrace());

/** Drops the remembered trace, so the next question asks again (the network changed). */
export function forgetTrace() {
  tracePromise = undefined;
}

/** The trace's `key=value` fields, plus local send/receive times. Fetched once and shared. */
function getTrace() {
  tracePromise ??= fetchTrace().catch(error => {
    tracePromise = undefined; // allow a later retry
    throw error;
  });
  return tracePromise;
}

/**
 * Wraps a row's `read`, which needs something from the trace, so that the row
 * says when there was no trace to read rather than that nothing was found.
 */
export const orUnreachable = read => async () => {
  try {
    await getTrace();
  } catch {
    return UNREACHABLE;
  }
  return read();
};

async function traceField(field) {
  try {
    return (await getTrace()).fields[field];
  } catch (error) {
    console.warn(`Could not read "${field}" from the trace endpoint:`, error);
    return undefined;
  }
}

export async function getIP() {
  const ip = await traceField('ip');
  if (ip) return ip;

  try {
    return JSON.parse(await fetchText(IP_FALLBACK_URL)).ip;
  } catch (error) {
    console.warn('Could not look up the IP address:', error);
    return undefined;
  }
}

export const getHttpUserAgent = () => traceField('uag');
export const getHttpVersion = () => traceField('http');
export const getTlsVersion = () => traceField('tls');
export const getKeyExchange = () => traceField('kex');
export const getCountryCode = () => traceField('loc');
export const getDataCenter = () => traceField('colo');
export const getWarp = () => traceField('warp');
/** "encrypted" or "plaintext": how the site's name was sent. Undefined if the address asked can't tell. */
export const getSni = () => traceField('sni');

/**
 * How far this device's clock can be ahead of Cloudflare's, from the `least`
 * to the `most`, in milliseconds (below zero is behind), or undefined if that
 * can't be worked out. It is a range because `ts` is in whole seconds, the
 * rest cut off, and was written at some moment between asking and hearing back.
 */
export async function getClockOffset() {
  try {
    const { fields, sent, received } = await getTrace();
    const second = Number(fields.ts) * 1000;
    // An empty `ts` counts as 0, and a clock set back during the wait
    // can't be compared.
    if (!Number.isFinite(second) || second <= 0 || received < sent) {
      return undefined;
    }
    return { least: sent - (second + 1000), most: received - second };
  } catch (error) {
    console.warn('Could not compare clocks with the trace endpoint:', error);
    return undefined;
  }
}
