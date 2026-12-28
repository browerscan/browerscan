import { publicAddress } from './connection';
import type { WebRTCReading } from './fingerprint/webrtc';

export type WebRTCVerdict = {
  status: 'safe' | 'leak' | 'same-network' | 'unknown';
  detail: string;
  /** Addresses confirmed on another network. */
  flagged: string[];
};

const verdict = (status: WebRTCVerdict['status'], detail: string, flagged: string[] = []) => ({ status, detail, flagged });

/** Only an address that differs needs a lookup. It tells a second address on one network from a leak. */
export async function assessWebRTC(requestIp: string | null, { ips, complete }: WebRTCReading): Promise<WebRTCVerdict> {
  const candidates = ips.filter(ip => publicAddress(ip));
  if (candidates.length === 0) {
    return verdict('unknown', complete
      ? 'WebRTC showed no public address. The browser or an extension may hide it. This does not test your VPN.'
      : 'The WebRTC check did not finish.');
  }
  if (!requestIp) return verdict('unknown', 'Your public IP is not available, so the WebRTC address cannot be compared.');

  const own = publicAddress(requestIp) ?? requestIp;
  const differing = candidates.filter(ip => publicAddress(ip) !== own);
  if (differing.length === 0) {
    return complete
      ? verdict('safe', 'WebRTC shows the same address as this page.')
      : verdict('unknown', 'The address matched, but the WebRTC check did not finish.');
  }

  try {
    const response = await fetch('/api/tools/leak-test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Send the address shown on the page, so the verdict and the display use one baseline.
      body: JSON.stringify({ ip: own, webrtc_ips: differing.slice(0, 5), webrtc_complete: complete })
    });
    if (!response.ok) throw new Error('Leak analysis failed');
    const { data } = await response.json() as { data: { webrtc: { status: string; explanation: string; leaked_ips: string[] } } };
    const { status, explanation, leaked_ips } = data.webrtc;
    return verdict(status === 'LEAK' ? 'leak' : status === 'WARN' ? 'same-network' : 'unknown', explanation, leaked_ips);
  } catch {
    return verdict('unknown', 'WebRTC used another address, but its network could not be checked.');
  }
}
