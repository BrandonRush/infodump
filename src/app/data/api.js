import { onRefresh } from './client';

// The site used to ask its own backend (api.infodump.io, no longer online) for
// the visitor's IP address and the User-Agent header the server received.
// Cloudflare's public trace endpoint reports both, allows cross-origin requests,
// and needs no key. If the endpoint changes, this is the only file to update.
const TRACE_URL = 'https://www.cloudflare.com/cdn-cgi/trace';
const IP_FALLBACK_URL = 'https://api.ipify.org?format=json';

async function fetchTrace() {
  const sent = Date.now();
  const response = await fetch(TRACE_URL, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Trace request failed: ${response.status}`);

  const text = await response.text();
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
  // When the request left and when the answer arrived, by the local clock.
  return { fields, sent, received };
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
    const response = await fetch(IP_FALLBACK_URL);
    return (await response.json()).ip;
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

/**
 * How far (in milliseconds) this device's clock is ahead of Cloudflare's, or
 * undefined if that can't be worked out. The request is assumed to take as
 * long to arrive as the answer does to come back.
 */
export async function getClockOffset() {
  try {
    const { fields, sent, received } = await getTrace();
    const serverTime = Number(fields.ts) * 1000;
    return Number.isFinite(serverTime)
      ? (sent + received) / 2 - serverTime
      : undefined;
  } catch (error) {
    console.warn('Could not compare clocks with the trace endpoint:', error);
    return undefined;
  }
}
