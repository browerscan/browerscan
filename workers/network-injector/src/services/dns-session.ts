/**
 * Short-lived DNS test sessions.
 *
 * A test name is <10 random><4 issue minute><10 MAC><1 index> in lower-case base32. The DNS observer
 * (services/dns-observer) checks the same MAC, so only names issued here are ever reported.
 */

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz' + '234567';
const TOKEN = /^[a-z2-7]{24}$/;
export const PROBES = 6;
const MAX_AGE_MINUTES = 10;
/** Some resolvers fan out. More addresses than this are counted, not listed. */
const MAX_RESOLVERS = 8;
/** The page reads at most three times. Each read can cost one lookup per listed resolver. */
const MAX_READS = 6;

const encoder = new TextEncoder();

async function hmac(key: string, text: string): Promise<Uint8Array> {
  const imported = await crypto.subtle.importKey('raw', encoder.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', imported, encoder.encode(text)));
}

function base32(bytes: Uint8Array): string {
  let bits = 0, value = 0, out = '';
  for (const byte of bytes) {
    value = (value << 8 | byte) & 0xffff;
    for (bits += 8; bits >= 5; bits -= 5) out += ALPHABET[value >> (bits - 5) & 31];
  }
  return out;
}

function sameText(a: string, b: string): boolean {
  let difference = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
  return difference === 0;
}

export async function tokenMac(key: string, body: string): Promise<string> {
  return base32(await hmac(key, 'dns-test-v1|' + body)).slice(0, 10);
}

export async function issueToken(key: string, now = Date.now()): Promise<string> {
  const minute = Math.floor(now / 60_000);
  const stamp = [15, 10, 5, 0].map(shift => ALPHABET[minute >> shift & 31]).join('');
  const body = base32(crypto.getRandomValues(new Uint8Array(7))).slice(0, 10) + stamp;
  return body + await tokenMac(key, body);
}

export async function validToken(key: string, token: string, now = Date.now()): Promise<boolean> {
  if (!TOKEN.test(token) || !sameText(await tokenMac(key, token.slice(0, 14)), token.slice(14))) return false;
  const issued = [...token.slice(10, 14)].reduce((sum, c) => sum << 5 | ALPHABET.indexOf(c), 0);
  const age = Math.floor(now / 60_000) - issued & 0xfffff;
  return age <= MAX_AGE_MINUTES || age === 0xfffff;
}

/** Reports are signed over the time and the exact body. The key itself is never sent. */
export async function validReport(key: string, at: string, body: string, signature: string, now = Date.now()): Promise<boolean> {
  if (!/^\d{10}$/.test(at) || Math.abs(now / 1000 - Number(at)) > 120) return false;
  const expected = [...await hmac(key, `dns-report-v1|${at}|${body}`)].map(b => b.toString(16).padStart(2, '0')).join('');
  return sameText(expected, signature);
}

export type DnsObservations = { resolvers: string[]; more: number };

/**
 * One object per test, in memory only. It never touches storage, so it leaves nothing behind when it is
 * evicted. Reports for a test that was not opened here are ignored.
 */
export class DnsSession {
  private opened = 0;
  private reads = 0;
  private more = 0;
  private resolvers = new Set<string>();

  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/open') {
      this.opened = Date.now();
      return Response.json({});
    }
    if (!this.opened || Date.now() - this.opened > MAX_AGE_MINUTES * 60_000) return Response.json(null);
    if (pathname === '/observe') {
      for (const ip of await request.json() as string[]) {
        if (this.resolvers.has(ip)) continue;
        if (this.resolvers.size < MAX_RESOLVERS) this.resolvers.add(ip);
        else this.more++;
      }
      return Response.json({});
    }
    if (++this.reads > MAX_READS) return Response.json(null);
    return Response.json({ resolvers: [...this.resolvers], more: this.more } satisfies DnsObservations);
  }
}
