import { webRtcStatus } from '@/lib/network-evidence';
import { Card, CardTitle } from '@/components/ui/card';
import type { ScanReport } from '@browserscan/types';

interface LeakPanelsProps {
  report: ScanReport;
}

export function LeakPanels({ report }: LeakPanelsProps) {
  const { webrtc, dns } = report.network.leaks;
  return (
    <div className="grid gap-4 [overflow-wrap:anywhere] lg:grid-cols-2">
      <Card>
        <CardTitle>WebRTC</CardTitle>
        <div className="mt-3 space-y-1 text-sm text-zinc-300">
          <p>Status: {webRtcStatus(report.network.leaks)}</p>
          {webrtc.ip ? <p>Observed IP: {webrtc.ip}</p> : <p>No public address recorded.</p>}
          {webrtc.region && <p>Region: {webrtc.region}</p>}
        </div>
      </Card>
      <Card>
        <CardTitle>DNS</CardTitle>
        <div className="mt-3 space-y-1 text-sm text-zinc-300">
          <p>Unknown · Resolver path not observed.</p>
          {dns.servers.length > 0 && <p>Reported servers: {dns.servers.join(', ')}</p>}
        </div>
      </Card>
    </div>
  );
}
