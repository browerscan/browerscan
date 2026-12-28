import type { ReactNode } from 'react';
import Link from 'next/link';
import type { ScanReport } from '@browserscan/types';
import { webRtcStatus } from '@/lib/network-evidence';
import { present, presentJoined } from '@/lib/present';
import { cn } from '@/lib/utils';

function Group({ title, rows, children }: { title: string; rows: Array<[string, string | null]>; children?: ReactNode }) {
  return (
    <div className="min-w-0">
      <h4 className="mb-2 text-sm font-semibold text-zinc-100">{title}</h4>
      <dl className="divide-y divide-zinc-800/80 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 py-2">
            <dt className="shrink-0 text-zinc-400">{label}</dt>
            <dd className={cn('min-w-0 text-right [overflow-wrap:anywhere]', value ? 'font-mono text-zinc-100' : 'text-zinc-400')}>{value ?? 'Not measured'}</dd>
          </div>
        ))}
      </dl>
      {children}
    </div>
  );
}

const panel = 'rounded-2xl border border-zinc-800 bg-[#101013] p-4 sm:p-6';

export function ConnectionReadings({ report, className }: { report: ScanReport; className?: string }) {
  const { leaks, protocols } = report.network;
  const server = report.meta.server;
  return (
    <section aria-label="Connection readings" className={cn(panel, className)}>
      <Group title="Connection" rows={[
        ['WebRTC address', present(leaks.webrtc.ip)],
        ['WebRTC result', webRtcStatus(leaks)],
        ['DNS resolver', null],
        ['HTTP version', present(protocols.http_version)],
        ['TLS version', present(protocols.tls_version)],
        ['TLS cipher', present(protocols.tls_cipher)],
        ['Served from', present(server?.colo)]
      ]}>
        <p className="mt-3 text-sm text-zinc-400">
          Served from is the data center that answered you. It is not your location. DNS: Resolver path not observed in a scan. Use the{' '}
          <Link href="/tools/leak-test" prefetch={false} className="text-emerald-300 underline underline-offset-4">leak test</Link>.
        </p>
      </Group>
    </section>
  );
}

export function DeviceReadings({ report, className }: { report: ScanReport; className?: string }) {
  const { hardware, software, extended } = report.fingerprint;
  const media = extended?.media_devices;
  return (
    <section aria-label="Browser and device readings" className={cn(panel, 'space-y-4', className)}>
      <div>
        <h3 className="text-lg font-semibold text-zinc-50">What this browser reveals</h3>
        <p className="mt-1 text-sm text-zinc-400">Any page can read these without asking. Sites combine them to recognise a returning browser.</p>
      </div>
      <div className="grid gap-x-10 gap-y-6 md:grid-cols-2 lg:grid-cols-3">
        <Group title="Settings" rows={[
          ['Time zone', present(software.timezone_name)],
          ['Languages', software.languages.join(', ') || null],
          ['Platform', present(extended?.platform)],
          ['Browser vendor', present(extended?.vendor)]
        ]} />
        <Group title="Hardware" rows={[
          ['Screen', present(hardware.screen)],
          ['Pixel ratio', present(extended?.pixel_ratio)],
          ['CPU threads', present(hardware.concurrency)],
          ['Memory', hardware.memory > 0 ? `${hardware.memory} GB (rounded)` : null],
          ['Touch points', extended?.touch_points === undefined ? null : String(extended.touch_points)],
          ['Media devices', media ? `${media.audioinput} mic, ${media.audiooutput} speaker, ${media.videoinput} camera` : null]
        ]} />
        <Group title="Fingerprint" rows={[
          ['Graphics', present(hardware.webgl_renderer)],
          ['Canvas hash', present(hardware.canvas_hash)],
          ['Font hash', present(software.fonts_hash)],
          ['Math hash', present(extended?.math_hash)]
        ]}>
          <p className="mt-3 text-sm text-zinc-400">A hash means nothing by itself. If it stays the same after you clear cookies, sites can still recognise you.</p>
        </Group>
      </div>
    </section>
  );
}
