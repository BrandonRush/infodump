import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  describeAddresses,
  familyOf,
  gatherCandidates,
  kindOf,
  parseCandidate,
} from './webrtc';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const srflx = address =>
  `candidate:842163049 1 udp 1677729535 ${address} 46397 typ srflx raddr 0.0.0.0 rport 0 generation 0`;
const host = address =>
  `candidate:1 1 udp 2113937151 ${address} 54321 typ host generation 0`;

describe('parseCandidate', () => {
  it('finds the address and the kind', () => {
    expect(parseCandidate(srflx('203.0.113.5'))).toEqual({
      address: '203.0.113.5',
      type: 'srflx',
    });
    expect(parseCandidate(host('192.168.1.7'))).toEqual({
      address: '192.168.1.7',
      type: 'host',
    });
    expect(parseCandidate(host('2001:db8::1'))).toEqual({
      address: '2001:db8::1',
      type: 'host',
    });
  });

  it('gives nothing for a line that is not one', () => {
    expect(parseCandidate('')).toBeUndefined();
    expect(parseCandidate(undefined)).toBeUndefined();
    expect(parseCandidate('candidate:1 1 udp')).toBeUndefined();
  });
});

describe('familyOf and kindOf', () => {
  it('tells IPv4 from IPv6', () => {
    expect(familyOf('203.0.113.5')).toBe(4);
    expect(familyOf('2001:db8::1')).toBe(6);
  });

  it('finds the addresses only this network can reach', () => {
    for (const address of [
      '10.1.2.3',
      '172.16.0.1',
      '172.31.255.1',
      '192.168.0.10',
      '169.254.1.1',
      '127.0.0.1',
      '100.64.0.1',
      '::1',
      'fe80::1',
      'fd12:3456::1',
    ]) {
      expect(kindOf(address), address).toBe('local');
    }
  });

  it('calls the rest public, even the ones that look a little like private ones', () => {
    for (const address of [
      '8.8.8.8',
      '172.32.0.1',
      '172.15.0.1',
      '100.128.0.1',
      '2001:db8::1',
    ]) {
      expect(kindOf(address), address).toBe('public');
    }
  });

  it('knows the names browsers give in place of an address', () => {
    expect(kindOf('1b2c3d4e-5f60-7a8b-9c0d-1e2f3a4b5c6d.local')).toBe('hidden');
  });
});

describe('describeAddresses', () => {
  it('lists each address once', () => {
    const { addresses } = describeAddresses(
      [host('192.168.1.7'), host('192.168.1.7'), 'junk'],
      '203.0.113.5'
    );
    expect(addresses).toEqual([
      { address: '192.168.1.7', kind: 'local', same: undefined },
    ]);
  });

  it('is happy with a public address that is the one the site sees', () => {
    const result = describeAddresses(
      [host('192.168.1.7'), srflx('203.0.113.5')],
      '203.0.113.5'
    );
    expect(result.leaks).toBe(false);
    expect(result.addresses.map(item => item.same)).toEqual([undefined, true]);
  });

  it('flags a public address that is not, as when a VPN leaks the real one', () => {
    const result = describeAddresses(
      [srflx('203.0.113.5'), srflx('198.51.100.9')],
      '203.0.113.5'
    );
    expect(result.leaks).toBe(true);
    expect(result.addresses.map(item => item.same)).toEqual([true, false]);
  });

  it('does not compare an IPv6 address with an IPv4 one', () => {
    const result = describeAddresses([srflx('2001:db8::1')], '203.0.113.5');
    expect(result.leaks).toBe(false);
    expect(result.addresses[0].same).toBeUndefined();
  });

  it('cannot compare without the address the site sees', () => {
    const result = describeAddresses([srflx('203.0.113.5')], undefined);
    expect(result.leaks).toBe(false);
    expect(result.addresses[0].same).toBeUndefined();
  });
});

/** A peer connection that says what it was told, and what it "finds". */
function stubPeerConnection({ lines = [], finish = true, offerFails } = {}) {
  const made = [];

  class FakePeerConnection {
    constructor(config) {
      this.config = config;
      this.close = vi.fn();
      this.createDataChannel = vi.fn();
      made.push(this);
    }

    createOffer() {
      return offerFails
        ? Promise.reject(offerFails)
        : Promise.resolve({ sdp: 'offer' });
    }

    async setLocalDescription() {
      for (const line of lines)
        this.onicecandidate({ candidate: { candidate: line } });
      if (finish) this.onicecandidate({ candidate: null });
    }
  }

  vi.stubGlobal('RTCPeerConnection', FakePeerConnection);
  return made;
}

describe('gatherCandidates', () => {
  it('collects what the browser finds, once it says it has finished, and closes up', async () => {
    const made = stubPeerConnection({
      lines: [host('192.168.1.7'), srflx('203.0.113.5')],
    });

    await expect(gatherCandidates()).resolves.toEqual([
      host('192.168.1.7'),
      srflx('203.0.113.5'),
    ]);
    expect(made[0].config.iceServers[0].urls).toMatch(/^stun:/);
    expect(made[0].createDataChannel).toHaveBeenCalled();
    expect(made[0].close).toHaveBeenCalledTimes(1);
  });

  it('gives what it has when the browser takes too long', async () => {
    vi.useFakeTimers();
    const made = stubPeerConnection({
      lines: [host('192.168.1.7')],
      finish: false,
    });

    const found = gatherCandidates({ timeout: 4000 });
    await vi.advanceTimersByTimeAsync(4000);

    await expect(found).resolves.toEqual([host('192.168.1.7')]);
    expect(made[0].close).toHaveBeenCalledTimes(1);
  });

  it('fails when the connection cannot be set up', async () => {
    const made = stubPeerConnection({ offerFails: new Error('no network') });

    await expect(gatherCandidates()).rejects.toThrow('no network');
    expect(made[0].close).toHaveBeenCalledTimes(1);
  });

  it('fails when there is no WebRTC at all', async () => {
    vi.stubGlobal('RTCPeerConnection', undefined);
    await expect(gatherCandidates()).rejects.toThrow();
  });
});
