/**
 * Pure address comparison for WebRTC evidence. URL parsing is used only for
 * IPv6 normalization; this module makes no request and has no DOM dependency.
 */
export function normalizeIpAddress(input: string): string | null {
  const value = input.trim().toLowerCase();
  if (!value) return null;
  if (!value.includes(':')) {
    const parts = value.split('.');
    if (parts.length !== 4 || parts.some(part => !/^(0|[1-9]\d{0,2})$/.test(part) || Number(part) > 255)) {
      return null;
    }
    return parts.map(Number).join('.');
  }

  // Disallow URL syntax, ports and zones before asking the standard parser.
  if (!/^[a-f0-9:.]+$/.test(value)) return null;
  try {
    const hostname = new URL('http://[' + value + ']/').hostname;
    if (!hostname.startsWith('[') || !hostname.endsWith(']')) return null;
    const normalized = hostname.slice(1, -1);
    const mapped = /^::ffff:([a-f0-9]{1,4}):([a-f0-9]{1,4})$/.exec(normalized);
    if (mapped) {
      const high = parseInt(mapped[1], 16);
      const low = parseInt(mapped[2], 16);
      return [high >>> 8, high & 255, low >>> 8, low & 255].join('.');
    }
    return normalized;
  } catch {
    return null;
  }
}

export function sameIpAddress(a: string, b: string): boolean {
  const left = normalizeIpAddress(a);
  return left !== null && left === normalizeIpAddress(b);
}

/** Local, shared, link-local, unspecified, loopback and multicast candidates. */
export function isLocalIpAddress(input: string): boolean {
  const value = normalizeIpAddress(input);
  if (!value) return false;
  if (!value.includes(':')) {
    const [first, second] = value.split('.').map(Number);
    return first === 0 || first === 10 || first === 127 || first >= 224 ||
      (first === 100 && second >= 64 && second <= 127) ||
      (first === 169 && second === 254) ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168);
  }

  if (value === '::' || value === '::1') return true;
  const first = parseInt(value.split(':')[0] || '0', 16);
  return (first & 0xfe00) === 0xfc00 || // Unique-local fc00::/7
    (first & 0xffc0) === 0xfe80 || // Link-local fe80::/10
    (first & 0xffc0) === 0xfec0 || // Deprecated site-local fec0::/10
    (first & 0xff00) === 0xff00; // Multicast ff00::/8
}
