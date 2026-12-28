import { printHeaders as privateHeaders } from '@browserscan/ui';

// An address cannot establish ownership. Never forward this request, even with an upstream configured.
export function GET() {
  return Response.json({ status: 'ok', data: [] }, { headers: privateHeaders });
}
