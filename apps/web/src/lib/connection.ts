export type Connection = {
  ip: string;
  family: 'IPv4' | 'IPv6';
  country?: string;
  http?: string;
  tls?: string;
  browser?: string;
  platform?: string;
  seen: number;
};

// Use the browser's standard host parser in memory. No navigation or DNS lookup.
// Only accept canonical dotted decimal or unscoped, globally routable IPv6.
export function publicAddress(value: string): string | undefined {
  if (!value || value.length > 45 || /[^0-9a-f:.]/i.test(value)) return;
  try {
    if (value.includes(':')) {
      const ip = new URL('https://[' + value + ']').hostname.slice(1, -1);
      const [prefix, subnet] = ip.split(':').map(part => parseInt(part || '0', 16));
      // Exclude special-purpose, documentation, transition and retired ranges.
      if (prefix < 0x2000 || prefix > 0x3fff || prefix === 0x2002 || prefix === 0x3ffe ||
          (prefix === 0x2001 && (subnet <= 0x1ff || subnet === 0xdb8)) ||
          (prefix === 0x3fff && subnet <= 0xfff)) return;
      return ip;
    }
    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(value) || new URL('https://' + value).hostname !== value) return;
    const [a, b, c] = value.split('.').map(Number);
    if (!a || a === 10 || a === 127 || a >= 224 ||
        (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)) || (b === 88 && c === 99))) ||
        (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
        (a === 203 && b === 0 && c === 113)) return;
    return value;
  } catch {
    return;
  }
}

/** Compare local observation times, independent of the server clock. */
export function dashboardAddress(
  scanIp: string | undefined, completedAt: number | undefined, connection: Connection | undefined
) {
  const scan = publicAddress(scanIp ?? '');
  const trace = connection && publicAddress(connection.ip);
  if (!connection || !trace || (scan && completedAt !== undefined && connection.seen <= completedAt)) {
    return { ip: scan ? scanIp : undefined, fromScan: Boolean(scan), changed: false };
  }
  // Without a completion timestamp we cannot establish a post-scan change.
  return {
    ip: connection.ip,
    fromScan: false,
    changed: Boolean(scan && completedAt !== undefined && connection.seen > completedAt && scan !== trace)
  };
}

const protocols = new Map([['http/1.0', 'HTTP/1.0'], ['http/1.1', 'HTTP/1.1'], ['http/2', 'HTTP/2'], ['http/3', 'HTTP/3']]);
const versions = new Map([['TLSv1.2', 'TLS 1.2'], ['TLSv1.3', 'TLS 1.3']]);

export function requestInfo(agent: string) {
  // Display broad labels only, never a version, device model or raw header.
  const browser = /Edg(?:A|iOS)?\//.test(agent) ? 'Edge'
    : /Firefox\/|FxiOS\//.test(agent) ? 'Firefox'
    : /Chrome\/|CriOS\//.test(agent) ? 'Chromium family'
    : /Version\/.+Safari\//.test(agent) ? 'Safari' : undefined;
  const platform = /Android/.test(agent) ? 'Android' : /iPhone|iPad/.test(agent) ? 'iOS / iPadOS'
    : /Windows NT/.test(agent) ? 'Windows' : /Macintosh/.test(agent) ? 'macOS'
    : /CrOS/.test(agent) ? 'ChromeOS' : /Linux/.test(agent) ? 'Linux' : undefined;
  return { browser, platform };
}

function countryName(code: string) {
  if (!/^[A-Z]{2}$/.test(code) || /^(XX|ZZ|EU|UN|QO|XA|XB)$/.test(code)) return;
  if (typeof Intl.DisplayNames !== 'function') return;
  return new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' }).of(code);
}

export function parseConnection(text: string, hostname: string, seen = Date.now()): Connection | undefined {
  if (text.length > 8192 || /[<>\0]/.test(text)) return;
  const fields = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    if (!line) continue;
    const split = line.indexOf('=');
    if (split < 1) return;
    const key = line.slice(0, split);
    if (!/^[a-z0-9_-]+$/.test(key)) return;
    if (!['ip', 'h', 'loc', 'http', 'tls', 'uag'].includes(key)) continue;
    if (fields.has(key)) return;
    fields.set(key, line.slice(split + 1));
  }
  const ip = fields.get('ip');
  if (!ip || !publicAddress(ip) || fields.get('h') !== hostname) return;
  return {
    ip, family: ip.includes(':') ? 'IPv6' : 'IPv4',
    country: countryName(fields.get('loc') ?? ''),
    http: protocols.get(fields.get('http') ?? ''),
    tls: versions.get(fields.get('tls') ?? ''),
    ...requestInfo(fields.get('uag') ?? ''),
    seen
  };
}

export async function readConnection(signal: AbortSignal) {
  // A delayed response to an earlier request must not replace a newer scan.
  const started = Date.now();
  const response = await fetch('/cdn-cgi/trace', {
    method: 'GET', credentials: 'omit', cache: 'no-store', redirect: 'error',
    referrerPolicy: 'no-referrer', mode: 'same-origin', signal
  });
  if (response.status !== 200 || response.redirected ||
      !/^text\/plain(?:;|$)/i.test(response.headers.get('content-type') ?? '') ||
      Number(response.headers.get('age')) > 0 ||
      /^(HIT|STALE|UPDATING)$/i.test(response.headers.get('cf-cache-status') ?? '')) return;
  return parseConnection(await response.text(), window.location.hostname, started);
}
