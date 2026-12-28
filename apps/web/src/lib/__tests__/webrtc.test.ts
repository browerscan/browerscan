import { afterEach, describe, expect, it, vi } from 'vitest';
import { candidateAddress, gatherWebRTC } from '../fingerprint/webrtc';
import { assessWebRTC } from '../webrtc-verdict';

const line = (address: string) => ({ candidate: `candidate:1 1 udp 2113937151 ${address} 54321 typ srflx raddr 0.0.0.0 rport 0` });

describe('candidateAddress', () => {
  it('reads short and long IPv6 as well as IPv4', () => {
    expect(candidateAddress(line('2606:4700::1111'))).toBe('2606:4700::1111');
    expect(candidateAddress(line('2606:4700:0:0:0:0:0:1111'))).toBe('2606:4700:0:0:0:0:0:1111');
    expect(candidateAddress(line('8.8.4.4'))).toBe('8.8.4.4');
    expect(candidateAddress({ address: '8.8.4.4', candidate: '' })).toBe('8.8.4.4');
  });

  it('skips hidden and malformed addresses', () => {
    for (const value of ['3f1c-2b.local', '', 'example']) expect(candidateAddress(line(value))).toBeUndefined();
  });
});

const done = (...ips: string[]) => ({ ips, complete: true });

describe('assessWebRTC', () => {
  afterEach(() => vi.unstubAllGlobals());
  const answer = (webrtc: object, ok = true) => {
    const fetch = vi.fn(async () => ({ ok, json: async () => ({ data: { webrtc } }) }));
    vi.stubGlobal('fetch', fetch);
    return fetch;
  };

  it('asks the server only when an address differs', async () => {
    const fetch = answer({});
    expect((await assessWebRTC('8.8.4.4', done('8.8.4.4'))).status).toBe('safe');
    expect((await assessWebRTC('2606:4700::1111', done('2606:4700:0:0:0:0:0:1111'))).status).toBe('safe');
    expect((await assessWebRTC('8.8.4.4', done())).status).toBe('unknown');
    expect((await assessWebRTC('8.8.4.4', done('192.168.1.2'))).status).toBe('unknown');
    expect((await assessWebRTC(null, done('8.8.4.4'))).status).toBe('unknown');
    expect((await assessWebRTC('8.8.4.4', { ips: ['8.8.4.4'], complete: false })).status).toBe('unknown');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('separates another network, the same network and a failed check', async () => {
    const fetch = answer({ status: 'LEAK', explanation: 'Other', leaked_ips: ['1.0.0.1'] });
    expect(await assessWebRTC('8.8.4.4', done('8.8.4.4', '1.0.0.1'))).toMatchObject({ status: 'leak', flagged: ['1.0.0.1'] });
    const [, request] = fetch.mock.calls[0] as unknown as [string, { body: string }];
    expect(JSON.parse(request.body)).toEqual({ ip: '8.8.4.4', webrtc_ips: ['1.0.0.1'], webrtc_complete: true });
    answer({ status: 'WARN', explanation: 'Same', leaked_ips: [] });
    expect((await assessWebRTC('8.8.4.4', done('2606:4700::1111'))).status).toBe('same-network');
    answer({}, false);
    expect((await assessWebRTC('8.8.4.4', done('1.0.0.1'))).status).toBe('unknown');
  });
});

describe('gatherWebRTC', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
  class Peer {
    static last: Peer;
    onicecandidate: ((event: { candidate: unknown }) => void) | null = null;
    onicegatheringstatechange = null;
    iceGatheringState = 'gathering';
    closed = 0;
    constructor() { Peer.last = this; }
    createDataChannel() {}
    createOffer = async () => ({});
    setLocalDescription = async () => {};
    close() { this.closed++; }
  }

  it('tells a finished check from a timeout and closes the connection once', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('RTCPeerConnection', Peer);
    const slow = gatherWebRTC(1000);
    Peer.last.onicecandidate?.({ candidate: line('8.8.4.4') });
    const peer = Peer.last;
    await vi.advanceTimersByTimeAsync(1000);
    expect(await slow).toEqual({ ips: ['8.8.4.4'], complete: false });
    expect([peer.closed, peer.onicecandidate]).toEqual([1, null]);

    const quick = gatherWebRTC(1000);
    Peer.last.onicecandidate?.({ candidate: line('8.8.4.4') });
    Peer.last.onicecandidate?.({ candidate: null });
    expect(await quick).toEqual({ ips: ['8.8.4.4'], complete: true });
  });

  it('is incomplete without WebRTC', async () => {
    vi.stubGlobal('RTCPeerConnection', undefined);
    expect(await gatherWebRTC(10)).toEqual({ ips: [], complete: false });
  });
});
