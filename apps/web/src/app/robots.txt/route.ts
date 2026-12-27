import { SITE_URL } from '@/lib/env.server';

export const dynamic = 'force-static';

export function GET() {
  const agents = [
    '*', 'OAI-SearchBot', 'ChatGPT-User', 'GPTBot', 'Claude-SearchBot', 'Claude-User',
    'ClaudeBot', 'anthropic-ai', 'PerplexityBot', 'Perplexity-User', 'Google-Extended',
    'CCBot', 'Applebot-Extended'
  ];
  const rules = [
    '# Public guide: ' + SITE_URL + '/llms.txt',
    ...agents.map(agent => 'User-agent: ' + agent),
    'Content-Signal: search=yes, ai-input=yes, ai-train=no',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /report',
    'Disallow: /tools/pdf-gen',
    'Disallow: /_next/',
    '',
    'Sitemap: ' + SITE_URL + '/sitemap.xml',
    ''
  ];
  return new Response(rules.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
