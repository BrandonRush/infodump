import { describe, expect, it } from 'vitest';

import {
  describeKex,
  describeProtocol,
  describeTls,
  formatProtocol,
  formatTls,
  isPostQuantum,
  transportParts,
  transportTags,
} from './transport';

describe('formatProtocol', () => {
  it('writes the trace’s and the browser’s names for a version the same way', () => {
    expect(formatProtocol('http/2')).toBe('HTTP/2');
    expect(formatProtocol('h2')).toBe('HTTP/2');
    expect(formatProtocol('h3')).toBe('HTTP/3');
    expect(formatProtocol('h3-29')).toBe('HTTP/3');
    expect(formatProtocol('http/3')).toBe('HTTP/3');
    expect(formatProtocol('http/1.1')).toBe('HTTP/1.1');
    expect(formatProtocol('HTTP/1.0')).toBe('HTTP/1.0');
  });

  it('leaves what it does not know as it was, and gives nothing for nothing', () => {
    expect(formatProtocol('spdy/3.1')).toBe('spdy/3.1');
    expect(formatProtocol('')).toBeUndefined();
    expect(formatProtocol(undefined)).toBeUndefined();
  });
});

describe('formatTls', () => {
  it('puts a space in it', () => {
    expect(formatTls('TLSv1.3')).toBe('TLS 1.3');
    expect(formatTls('TLSv1.2')).toBe('TLS 1.2');
    expect(formatTls('TLSv1')).toBe('TLS 1');
  });

  it('leaves the rest alone', () => {
    expect(formatTls('SSLv3')).toBe('SSLv3');
    expect(formatTls(undefined)).toBeUndefined();
  });
});

describe('isPostQuantum', () => {
  it('knows the hybrids that include ML-KEM, or Kyber before it was finished', () => {
    expect(isPostQuantum('X25519MLKEM768')).toBe(true);
    expect(isPostQuantum('X25519Kyber768Draft00')).toBe(true);
    expect(isPostQuantum('SecP256r1MLKEM768')).toBe(true);
  });

  it('does not take an ordinary exchange for one', () => {
    expect(isPostQuantum('X25519')).toBe(false);
    expect(isPostQuantum('P-256')).toBe(false);
    expect(isPostQuantum(undefined)).toBe(false);
  });
});

describe('transportParts', () => {
  it('lists what there is, in order, as written on the page', () => {
    expect(
      transportParts({ http: 'h2', tls: 'TLSv1.3', kex: 'X25519MLKEM768' })
    ).toEqual(['HTTP/2', 'TLS 1.3', 'X25519MLKEM768']);
  });

  it('says whether the site’s name was encrypted, before the key exchange', () => {
    expect(
      transportParts({ http: 'h2', kex: 'X25519', sni: 'encrypted' })
    ).toEqual(['HTTP/2', 'ECH', 'X25519']);
    expect(transportParts({ http: 'h2', sni: 'plaintext' })).toEqual([
      'HTTP/2',
      'No ECH',
    ]);
    // "off" is a connection with no name in it to hide.
    expect(transportParts({ http: 'h2', sni: 'off' })).toEqual(['HTTP/2']);
  });

  it('skips what the server did not say', () => {
    expect(transportParts({ tls: 'TLSv1.3' })).toEqual(['TLS 1.3']);
    expect(transportParts({})).toEqual([]);
  });
});

describe('what each part means', () => {
  it('says what an HTTP version is, by either name', () => {
    expect(describeProtocol('h3')).toMatch(/^HTTP\/3: .*QUIC/);
    expect(describeProtocol('http/2')).toMatch(/^HTTP\/2: /);
    expect(describeProtocol('spdy/3.1')).toBeUndefined();
    expect(describeProtocol(undefined)).toBeUndefined();
  });

  it('says what a TLS version is, and that an old one is old', () => {
    expect(describeTls('TLSv1.3')).toMatch(/^TLS 1.3: /);
    expect(describeTls('TLSv1.0')).toMatch(/Outdated/);
    expect(describeTls('SSLv3')).toBeUndefined();
  });

  it('says what a key exchange is', () => {
    expect(describeKex('X25519MLKEM768')).toMatch(/quantum/);
    expect(describeKex('X25519Kyber768Draft00')).toMatch(/quantum/);
    expect(describeKex('X25519')).toMatch(/^X25519: /);
    expect(describeKex('secp256r1')).toMatch(/elliptic-curve/);
    expect(describeKex('P-256')).toMatch(/elliptic-curve/);
  });

  it('does not guess at a key exchange it has not heard of', () => {
    expect(describeKex('MadeUp9000')).toBeUndefined();
    expect(describeKex('')).toBeUndefined();
    expect(describeKex(undefined)).toBeUndefined();
  });

  it('says what encrypting the site’s name does', () => {
    const [yes] = transportTags({ sni: 'encrypted' });
    const [no] = transportTags({ sni: 'plaintext' });
    expect(yes.tip).toMatch(/^Encrypted Client Hello: .*hidden/);
    expect(no.tip).toMatch(/^No Encrypted Client Hello: .*secure DNS/);
  });

  it('pairs each part there is with what it means', () => {
    expect(
      transportTags({ http: 'h2', tls: 'TLSv1.3', kex: 'MadeUp9000' })
    ).toEqual([
      { label: 'HTTP/2', tip: expect.stringMatching(/^HTTP\/2: /) },
      { label: 'TLS 1.3', tip: expect.stringMatching(/^TLS 1.3: /) },
      { label: 'MadeUp9000', tip: undefined },
    ]);
    expect(transportTags({})).toEqual([]);
  });
});
