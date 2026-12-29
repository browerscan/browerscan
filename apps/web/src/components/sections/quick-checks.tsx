import Link from 'next/link';
import {
  ArrowRight, ArrowUpRight, CodeXml, FileCode2, Info, Layers3,
  Network, Radio, ScanFace, Server, Shield, type LucideIcon
} from 'lucide-react';
import { systemTools } from '@/lib/system-tools';
import { FingerprintStrip } from './fingerprint-strip';
import { groups, GroupHeading, groupAction, groupBox, groupRows } from './diagnostic-group';

type Shortcut = { title: string; href: string; Icon: LucideIcon };
const systemIcons = { javascript: CodeXml, 'client-hints': ScanFace, features: Layers3, 'do-not-track': Shield };
const browserTools: Shortcut[] = systemTools.flatMap(({ id, title }) => id === 'timezone' ? [] : [
  { title, href: '/tools/system/' + id, Icon: systemIcons[id] }
]);
const networkTools: Shortcut[] = [
  { title: 'WebRTC leak', href: '/tools/leak-test#webrtc', Icon: Radio },
  { title: 'DNS resolvers', href: '/tools/leak-test#dns', Icon: Server },
  { title: 'IPv6 access', href: '/tools/leak-test#ipv6', Icon: Network },
  { title: 'HTTP Headers', href: '/tools/headers', Icon: FileCode2 }
];

function Shortcuts({ browser = false }: { browser?: boolean }) {
  const tools = browser ? browserTools : networkTools;
  const group = browser ? groups[0] : groups[2];
  return (
    <section className={`${groupBox} ${group.panel}`} aria-label={group.name + ' checks'}>
      <GroupHeading group={group} label={browser ? 'Browser & system' : 'Network & IP'} caption={browser ? 'On this device' : 'Connection tests'} />
      <div className={groupRows}>
        {tools.map(({ title, href, Icon }) => (
          <Link key={href} href={href} prefetch={false} className={groupAction}
            aria-describedby={href.includes('leak-test') ? 'leak-scope' : undefined}>
            <Icon size={15} aria-hidden className={`shrink-0 ${browser ? 'text-rose-300/80' : 'text-cyan-300/80'}`} />
            {title}
            <ArrowUpRight aria-hidden size={14} className="ml-auto hidden shrink-0 text-slate-500 group-hover:text-slate-100 min-[390px]:block" />
          </Link>
        ))}
      </div>
    </section>
  );
}

export function QuickChecks({ busy }: { busy: boolean }) {
  return (
    <div>
      <nav aria-label="Explore diagnostics" className="grid scroll-mt-[72px] items-start gap-3 md:grid-cols-3 xl:gap-4">
        <Shortcuts browser />
        <FingerprintStrip isDemo={false} busy={busy} />
        <Shortcuts />
      </nav>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 text-xs leading-5 text-slate-400">
        <p id="leak-scope" className="flex items-start gap-2">
          <Info size={14} className="mt-[3px] shrink-0" aria-hidden />
          Opening WebRTC, DNS or IPv6 runs all three checks and contacts external services.
        </p>
        <Link href="/tools" prefetch={false} className="inline-flex min-h-9 items-center gap-1.5 font-medium text-emerald-300 hover:underline">
          All tools <ArrowRight size={14} aria-hidden />
        </Link>
      </div>
    </div>
  );
}
