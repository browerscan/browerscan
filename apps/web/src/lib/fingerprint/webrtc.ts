/**
 * WebRTC IP Leak Detection
 * Uses STUN servers to discover local and public IPs via WebRTC
 */

const STUN_SERVERS = [
  'stun:stun.l.google.com:19302',
  'stun:stun1.l.google.com:19302',
  'stun:stun.cloudflare.com:3478'
];

type RTCPeerConnectionType = typeof RTCPeerConnection;

interface ExtendedWindow extends Window {
  webkitRTCPeerConnection?: RTCPeerConnectionType;
  mozRTCPeerConnection?: RTCPeerConnectionType;
}

function getRTCPeerConnection(): RTCPeerConnectionType | undefined {
  const win = window as ExtendedWindow;
  return window.RTCPeerConnection || win.webkitRTCPeerConnection || win.mozRTCPeerConnection;
}

/** Read the connection address of an ICE candidate. mDNS names (".local") hide it and are skipped. */
export function candidateAddress({ address, candidate }: { address?: string | null; candidate: string }): string | undefined {
  // candidate:<foundation> <component> <protocol> <priority> <address> <port> typ <type> ...
  const value = (address || candidate.split(' ')[4] || '').replace(/%.*$/, '');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(value)) return value;
  if (/^[0-9a-f:.]+$/i.test(value) && value.includes(':')) return value.toLowerCase();
}

export type WebRTCReading = { ips: string[]; complete: boolean };

/** Collect candidate addresses. `complete` is false when gathering stopped early or is unavailable. */
export function gatherWebRTC(timeoutMs = 4000): Promise<WebRTCReading> {
  return new Promise((resolve) => {
    const ips = new Set<string>();
    let pc: RTCPeerConnection | undefined;
    const finish = (complete: boolean) => {
      clearTimeout(timeout);
      if (pc) {
        pc.onicecandidate = pc.onicegatheringstatechange = null;
        pc.close();
      }
      resolve({ ips: [...ips], complete });
    };
    const timeout = setTimeout(() => finish(false), timeoutMs);

    try {
      const PeerConnection = getRTCPeerConnection();
      if (!PeerConnection) return finish(false);
      pc = new PeerConnection({ iceServers: STUN_SERVERS.map(urls => ({ urls })) });
      // A data channel is enough to start candidate gathering.
      pc.createDataChannel('');
      pc.onicecandidate = ({ candidate }) => {
        if (!candidate) return finish(true);
        const ip = candidateAddress(candidate);
        if (ip) ips.add(ip);
      };
      pc.onicegatheringstatechange = () => {
        if (pc?.iceGatheringState === 'complete') finish(true);
      };
      pc.createOffer().then(offer => pc?.setLocalDescription(offer)).catch(() => finish(false));
    } catch {
      finish(false);
    }
  });
}

/**
 * Check if WebRTC is supported
 */
export function isWebRTCSupported(): boolean {
  return !!getRTCPeerConnection();
}

/**
 * Get detailed WebRTC capabilities
 */
export function getWebRTCCapabilities(): {
  supported: boolean;
  mediaDevices: boolean;
  getUserMedia: boolean;
  getDisplayMedia: boolean;
} {
  return {
    supported: !!getRTCPeerConnection(),
    mediaDevices: !!navigator.mediaDevices,
    getUserMedia: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    getDisplayMedia: !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia)
  };
}
