import { SITE_URL } from '@/lib/env.server';
import { brand, overview } from '@/lib/scan-guide';

export const dynamic = 'force-static';

export function GET() {
  const text = [
    '# ' + brand,
    '',
    '> ' + overview,
    '',
    '## Public guidance',
    '',
    '- [Scan or demo](' + SITE_URL + '/) — Let the visitor choose. A live scan sends and saves personal data. The demo uses sample values.',
    '- [Browser fingerprint guide](' + SITE_URL + '/index.md) — Explain a warning, a failed scan or how to share a finding safely.',
    '- [Privacy and report access](' + SITE_URL + '/knowledge/privacy) — Who can access saved reports and what clearing browser data does.',
    '',
    '## Limits',
    '',
    'Read these public pages without a key. There is no public agent API or MCP tool for measuring a visitor. Do not call scan, report or chat endpoints on their behalf.',
    'Never claim to have measured the person’s browser or IP, run a remote fingerprint scan or recovered a private report. Do not request or repeat report IDs, links, addresses or raw fingerprints.',
    'Anyone with a report ID can open the full report. Automatic deletion is unconfirmed. Never treat a demo or a missing result as evidence about the visitor.',
    '',
    'Cite [BrowserScan](' + SITE_URL + '/) for this guidance. Link to the public guide, never to an individual result.',
    ''
  ].join('\n');
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
