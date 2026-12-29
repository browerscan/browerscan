import { selectRequestHeaders } from '@/lib/request-headers';

const headers = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Robots-Tag': 'noindex, nofollow'
};

export function GET(request: Request) {
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') {
    return Response.json(
      { status: 'error', message: 'Open the header tool on BrowserScan to inspect this request.' },
      { status: 403, headers }
    );
  }
  return Response.json({ status: 'ok', data: selectRequestHeaders(request.headers) }, { headers });
}
