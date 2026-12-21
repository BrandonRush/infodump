// What WebRTC gives away. A page can ask the browser to set up a peer
// connection, and the addresses it finds for itself while doing that (its
// own, and the public one a STUN server sees) are readable by script, which
// is how a VPN's real address has leaked before.

// Cloudflare's public STUN server: the site already asks Cloudflare for the
// visitor's address, so this adds no one new to the list.
export const STUN_URL = 'stun:stun.cloudflare.com:3478';

/** The peer connection class, under the name older browsers gave it. */
export const peerConnectionClass = () =>
  window.RTCPeerConnection ?? window.webkitRTCPeerConnection;

/**
 * The address and kind ("host", "srflx", "relay") in an ICE candidate line, or
 * undefined for anything else.
 */
export function parseCandidate(line) {
  const parts = String(line ?? '')
    .trim()
    .split(/\s+/);
  const typeAt = parts.indexOf('typ');
  if (typeAt < 0 || parts.length < 8) return undefined;

  return { address: parts[4], type: parts[typeAt + 1] };
}

/** 4 or 6, for an IP address. */
export const familyOf = address => (address.includes(':') ? 6 : 4);

/**
 * 'hidden' for the random `.local` names browsers now hand out in place of a
 * device's own address, 'local' for an address only this network can reach,
 * and 'public' for the rest.
 */
export function kindOf(address) {
  if (/\.local$/i.test(address)) return 'hidden';

  if (familyOf(address) === 4) {
    const [a, b] = address.split('.').map(Number);
    const isLocal =
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254) ||
      (a === 100 && b >= 64 && b <= 127); // carrier-grade NAT
    return isLocal ? 'local' : 'public';
  }

  const lower = address.toLowerCase();
  const isLocal =
    lower === '::1' ||
    lower.startsWith('fe80') ||
    lower.startsWith('fc') ||
    lower.startsWith('fd');
  return isLocal ? 'local' : 'public';
}

/**
 * Each address once, with its kind, and whether a public one is the address
 * the site sees (`same`; undefined for an address of the other kind of
 * address, which can't be compared). `leaks` is true when a public address
 * differs from the visitor's own.
 */
export function describeAddresses(lines, publicIp) {
  const seen = new Set();
  const addresses = [];

  for (const line of lines) {
    const candidate = parseCandidate(line);
    if (!candidate || seen.has(candidate.address)) continue;
    seen.add(candidate.address);

    const kind = kindOf(candidate.address);
    const comparable =
      kind === 'public' &&
      typeof publicIp === 'string' &&
      familyOf(publicIp) === familyOf(candidate.address);
    addresses.push({
      address: candidate.address,
      kind,
      same: comparable ? candidate.address === publicIp : undefined,
    });
  }

  return {
    addresses,
    leaks: addresses.some(item => item.same === false),
  };
}

/**
 * Starts a peer connection to see what addresses it finds, and gives back the
 * candidate lines once it has finished looking (or after `timeout` ms).
 */
export function gatherCandidates({ timeout = 4000, stun = STUN_URL } = {}) {
  const PeerConnection = peerConnectionClass();

  return new Promise((resolve, reject) => {
    const lines = [];
    let connection;
    let timer;
    let done = false;

    const finish = error => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try {
        connection.close();
      } catch {
        // Already closed.
      }
      if (error) reject(error);
      else resolve(lines);
    };

    try {
      connection = new PeerConnection({ iceServers: [{ urls: stun }] });
      // Something must be offered for the browser to look for addresses.
      connection.createDataChannel('infodump');
      connection.onicecandidate = event => {
        if (event.candidate) lines.push(event.candidate.candidate);
        else finish();
      };
      timer = setTimeout(() => finish(), timeout);
      connection
        .createOffer()
        .then(offer => connection.setLocalDescription(offer))
        .catch(finish);
    } catch (error) {
      finish(error);
    }
  });
}
