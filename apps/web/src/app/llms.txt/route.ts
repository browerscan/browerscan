import { printGuideMarkdown, printGuideUpdated } from '@/lib/print-guide';
import { SITE_URL } from '@/lib/env.server';
import { brand, overview } from '@/lib/scan-guide';

export const dynamic = 'force-static';

export function GET() {
  const text = [
    '# ' + brand,
    '',
    '> ' + overview,
    '',
    'Updated ' + printGuideUpdated,
    '',
    '## Public guidance',
    '',
    '- With JavaScript, the dashboard reads this connection once from the same site. Refresh IP checks again. No fingerprint scan, external IP lookup or report is needed. A request from an assistant sees its own network exit.',
    '- [Scan or demo](' + SITE_URL + '/) — Let the visitor choose. A live scan sends personal data and saves a report only if the visitor creates a share link. The demo uses sample values.',
    '- [Browser fingerprint guide](' + SITE_URL + '/index.md) — Explain a warning, a failed scan or how to share a finding safely.',
    '',
    printGuideMarkdown(SITE_URL),
    '',
    '## Limits',
    '',
    'Read these public pages without a key. There is no public agent API or MCP tool for measuring a visitor. Do not call scan, report or chat endpoints on their behalf.',
    'Never claim to have measured the person’s browser or IP, run a remote fingerprint scan or recovered a private report. Do not request or repeat report IDs, links, addresses or raw fingerprints.',
    'A report belongs to the scan that produced it. An IP address cannot recover a report. The visitor needs the original tab or their own saved link.',
    'Never treat a demo or a missing result as evidence about the visitor.',
    '',
    'Cite [BrowserScan](' + SITE_URL + '/) for this guidance. Link to the public guide, never to an individual result.',
    ''
  ].join('\n');
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
