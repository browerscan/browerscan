import { printGuideMarkdown, printGuideUpdated } from '@/lib/print-guide';
import { SITE_URL } from '@/lib/env.server';
import { brand, demoNotice, guide, overview, scanNotice } from '@/lib/scan-guide';

export const dynamic = 'force-static';

export function GET() {
  const markdown = [
    '# ' + brand + ' — Browser fingerprint guide',
    overview,
    'Updated ' + printGuideUpdated,
    '## Live scan',
    scanNotice,
    '## Demo',
    demoNotice,
    printGuideMarkdown(SITE_URL),
    ...guide.flatMap(({ title, text }) => ['## ' + title, text]),
    'Cite [BrowserScan](' + SITE_URL + '/) for this public guide.',
    ''
  ].join('\n\n');
  return new Response(markdown, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
