// How the connection to the server is described: the HTTP version, the TLS
// version, the key exchange and whether the site's name was encrypted, as the trace endpoint and the browser spell
// them (which isn't the same way).

/** "HTTP/2" for "h2" or "http/2", and so on; anything unknown is left as it is. */
export function formatProtocol(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return undefined;

  const lower = text.toLowerCase();
  if (['h2', 'http/2', 'http/2.0'].includes(lower)) return 'HTTP/2';
  if (lower === 'http/3' || /^h3(-|$)/.test(lower)) return 'HTTP/3';
  if (lower === 'http/1.1') return 'HTTP/1.1';
  if (lower === 'http/1.0') return 'HTTP/1.0';
  return text;
}

/** "TLS 1.3" for "TLSv1.3". */
export function formatTls(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return undefined;

  const version = /^TLSv?(\d(?:\.\d)?)$/i.exec(text);
  return version ? `TLS ${version[1]}` : text;
}

/** Whether a key exchange mixes in a post-quantum algorithm (ML-KEM, or its Kyber draft). */
export const isPostQuantum = kex => /mlkem|kyber/i.test(String(kex ?? ''));

const PROTOCOLS = {
  'HTTP/3': 'The newest HTTP: sent over QUIC (UDP) rather than TCP.',
  'HTTP/2': 'Many requests share one connection.',
  'HTTP/1.1': 'The older HTTP: one request at a time on each connection.',
  'HTTP/1.0': 'Very old HTTP: every request opens a new connection.',
};

const TLS = {
  'TLS 1.3': 'The current version of the encryption on the connection.',
  'TLS 1.2':
    'An older version of the encryption on the connection, still common.',
  'TLS 1.1': 'Outdated: browsers have dropped it.',
  'TLS 1.0': 'Outdated: browsers have dropped it.',
};

/** What an HTTP version means, or undefined. */
export const describeProtocol = raw => {
  const name = formatProtocol(raw);
  return name && Object.hasOwn(PROTOCOLS, name)
    ? `${name}: ${PROTOCOLS[name]}`
    : undefined;
};

/** What a TLS version means, or undefined. */
export const describeTls = raw => {
  const name = formatTls(raw);
  return name && Object.hasOwn(TLS, name) ? `${name}: ${TLS[name]}` : undefined;
};

/** What a key exchange is, or undefined for one that isn't known. */
export function describeKex(kex) {
  const name = String(kex ?? '').trim();
  if (isPostQuantum(name)) {
    return `${name}: agrees the key with an algorithm built to resist future quantum computers, alongside a classic one.`;
  }
  if (/^x25519$/i.test(name)) {
    return `${name}: the usual modern way for both sides to agree a secret key.`;
  }
  if (/^(secp(256|384|521)r1|p-?(256|384|521)|prime256v1)$/i.test(name)) {
    return `${name}: an elliptic-curve key exchange, widely used.`;
  }
  return undefined;
}

// How the site's name (the "SNI") was sent. A connection can also have none
// ("off"), which says nothing.
const ECH = {
  encrypted: {
    label: 'ECH',
    tip: 'Encrypted Client Hello: the name of the site was hidden from your network as you connected.',
  },
  plaintext: {
    label: 'No ECH',
    tip: 'No Encrypted Client Hello: your network could see the name of the site you connected to. Browsers that can hide it usually need secure DNS turned on.',
  },
};

/** The parts of a `{ http, tls, kex, sni }` that there are, as `{ label, tip }`. */
export const transportTags = ({ http, tls, kex, sni }) =>
  [
    { label: formatProtocol(http), tip: describeProtocol(http) },
    { label: formatTls(tls), tip: describeTls(tls) },
    Object.hasOwn(ECH, sni ?? '') ? ECH[sni] : {},
    // Last, so that its "Post-quantum" shield comes right after it.
    { label: String(kex ?? '').trim(), tip: describeKex(kex) },
  ].filter(tag => tag.label);

/** The parts of a `{ http, tls, kex, sni }` that there are, as written on the page. */
export const transportParts = value =>
  transportTags(value).map(tag => tag.label);
