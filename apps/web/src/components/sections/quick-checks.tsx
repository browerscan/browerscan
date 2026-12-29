import Link from 'next/link';
import { ArrowUpRight, Cookie, Globe2, Network, Radio, Server, ShieldCheck } from 'lucide-react';

const links = [
  { title: 'IP intelligence', href: '/tools/ip-lookup', text: 'Location, ASN and risk', icon: Globe2, color: 'text-sky-300' },
  { title: 'WebRTC leaks', href: '/tools/leak-test#webrtc', text: 'Compare public addresses', icon: Radio, color: 'text-emerald-300' },
  { title: 'DNS resolvers', href: '/tools/leak-test#dns', text: 'See who answers queries', icon: Server, color: 'text-violet-300' },
  { title: 'IPv6 access', href: '/tools/leak-test#ipv6', text: 'Check reachability', icon: Network, color: 'text-sky-300' },
  { title: 'Cookie access', href: '/tools/cookie-check', text: 'Inspect this site’s cookies', icon: Cookie, color: 'text-amber-300' },
  { title: 'Network exposure', href: '/tools/port-scan', text: 'Hosting, VPN and proxy', icon: ShieldCheck, color: 'text-emerald-300' }
];

export function QuickChecks() {
  return (
    <section aria-labelledby="quick-title" className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h2 id="quick-title" className="text-base font-semibold tracking-tight">Network &amp; privacy tests</h2>
        <Link href="/tools" className="inline-flex min-h-10 items-center gap-1 text-xs font-medium text-emerald-300">All tools <ArrowUpRight size={14} aria-hidden /></Link>
      </div>
      <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[#252e3b] bg-[#252e3b] md:grid-cols-3">
        {links.map(({ title, icon: Icon, href, text, color }) => (
          <li key={title} className="min-w-0">
            <Link href={href} prefetch={false} className="group flex h-full items-start gap-2 bg-[#101620] p-3 hover:bg-[#172232] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-300 sm:gap-3 sm:p-4">
              <Icon aria-hidden size={17} className={`mt-0.5 shrink-0 ${color}`} />
              <div className="min-w-0">
                <span className="block text-[13px] font-medium leading-5 text-slate-100">{title}</span>
                <span className="mt-1 block text-xs leading-4 text-slate-400">{text}</span>
              </div>
              <ArrowUpRight aria-hidden size={15} className="ml-auto hidden shrink-0 text-slate-500 group-hover:text-emerald-300 sm:block" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-xs leading-relaxed text-slate-400">Opening WebRTC, DNS or IPv6 runs all three network checks and contacts external services.</p>
    </section>
  );
}
