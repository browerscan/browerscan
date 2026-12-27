import { printHeaders as reportHeaders } from '@browserscan/ui';

// Keep the legacy response shape without forwarding a shared address to the Worker.
export function GET() {
  return Response.json(
    { status: 'error', message: 'Latest scan not found' },
    { status: 404, headers: reportHeaders }
  );
}
