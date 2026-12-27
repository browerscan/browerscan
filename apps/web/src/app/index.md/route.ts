import { SITE_URL } from '@/lib/env.server';
import { brand, demoNotice, guide, overview, scanNotice, updated } from '@/lib/scan-guide';

export const dynamic = 'force-static';

export function GET() {
  const markdown = [
    '# ' + brand + ' — Browser fingerprint guide',
    overview,
    'Updated ' + updated,
    '## Live scan',
    scanNotice,
    '## Demo',
    demoNotice,
    ...guide.flatMap(({ title, text }) => ['## ' + title, text]),
    '[Open BrowserScan](' + SITE_URL + '/) · [Privacy and report access](' + SITE_URL + '/knowledge/privacy)',
    ''
  ].join('\n\n');
  return new Response(markdown, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
