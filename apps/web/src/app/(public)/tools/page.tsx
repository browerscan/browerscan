import Link from 'next/link';
import { systemTools } from '@/lib/system-tools';
import {
  ArrowUpRight, ChevronRight, Clock3, CodeXml, Cookie, FileCode2, Fingerprint, Globe2, Layers3, MousePointer2, ScanFace, Shield,
  Network, Printer, RadioTower, ShieldCheck, SlidersHorizontal, type LucideIcon
} from 'lucide-react';

type Tool = {
  href: string;
  title: string;
  desc: string;
  scope: string;
  icon: LucideIcon;
};

const systemIcons = { javascript: CodeXml, 'client-hints': ScanFace, features: Layers3, 'do-not-track': Shield, timezone: Clock3 };

const groups: { title: string; tools: Tool[] }[] = [
  {
    title: 'Network & IP',
    tools: [
      {
        href: '/tools/ip-lookup', title: 'IP Intelligence', icon: Globe2, scope: 'IP lookup',
        desc: 'Check your IP or enter an address for approximate geolocation, ASN and reputation.'
      },
      {
        href: '/tools/leak-test', title: 'WebRTC & DNS Leak Test', icon: RadioTower, scope: 'Runs on open',
        desc: 'Compare WebRTC IP evidence, identify DNS resolvers and check IPv6. Opening any result runs all three checks.'
      },
      {
        href: '/tools/headers', title: 'HTTP Headers', icon: FileCode2, scope: 'This site only',
        desc: 'Inspect selected headers received by the site on a new request without cookies.'
      },
      {
        href: '/tools/port-scan', title: 'Network Exposure Assessment', icon: Network, scope: 'IP lookup',
        desc: 'Check a public IP for hosting, proxy, VPN and Tor labels. This tool does not probe TCP ports.'
      }
    ]
  },
  {
    title: 'Browser & system',
    tools: systemTools.map(({ id, title, description }) => ({
      title, desc: description, href: '/tools/system/' + id, icon: systemIcons[id], scope: 'On device'
    }))
  },
  {
    title: 'Browser & reports',
    tools: [
      {
        href: '/', title: 'Browser fingerprint scan', icon: Fingerprint, scope: 'Manual scan',
        desc: 'Inspect device signals, review mismatches and compare checks after changing your VPN or settings.'
      },
      {
        href: '/tools/cookie-check', title: 'Cookie Analyzer', icon: Cookie, scope: 'This site only',
        desc: 'See which cookies scripts on this site can read. HttpOnly cookies stay hidden.'
      },
      {
        href: '/tools/pdf-gen', title: 'PDF Report Generator', icon: Printer, scope: 'Scan required',
        desc: 'Print a completed live report from this tab or save it as a PDF on your device.'
      }
    ]
  },
  {
    title: 'Interactive labs',
    tools: [
      {
        href: '/simulation/recaptcha', title: 'reCAPTCHA score simulator', icon: SlidersHorizontal, scope: 'Simulation',
        desc: 'Move the slider to explore score thresholds. The score is simulated.'
      },
      {
        href: '/simulation/turnstile', title: 'Cloudflare Turnstile', icon: ShieldCheck, scope: 'Verification',
        desc: 'Try the demo or verify a token with Cloudflare when the live widget is available.'
      },
      {
        href: '/simulation/behavior', title: 'Behavior analysis', icon: MousePointer2, scope: 'Practice area',
        desc: 'Review pointer movement and timing. Server analysis sends recorded events, so avoid typing private information.'
      }
    ]
  }
];

const results = [
  { id: 'webrtc', label: 'WebRTC' },
  { id: 'dns', label: 'DNS' },
  { id: 'ipv6', label: 'IPv6' }
];

export default function ToolsIndexPage() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-50">Security Tools</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
          Choose a check below. Network tools share the addresses they test with outside services.
        </p>
      </header>

      <nav aria-label="Security tools" className="space-y-5">
        {groups.map(({ title, tools }) => (
          <section key={title} id={title === 'Browser & system' ? 'system' : undefined} className="scroll-mt-20 overflow-hidden rounded-2xl border border-[#252e3b] bg-[#101620]">
            <h2 className="border-b border-[#252e3b] px-4 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-400 sm:px-5">
              {title}
            </h2>
            <ul className="divide-y divide-[#252e3b]">
              {tools.map(({ href, title: name, icon: Icon, desc, scope }) => {
                const description = (href.split('/').pop() || 'scan') + '-description';
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      prefetch={false}
                      aria-label={name}
                      aria-describedby={description}
                      className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-4 transition-colors hover:bg-white/[0.035] focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-emerald-300 sm:grid-cols-[auto_minmax(0,1fr)_auto_auto] sm:gap-x-4 sm:px-5"
                    >
                      <Icon size={19} className="text-[#5de4bf]" aria-hidden />
                      <h3 className="font-semibold text-slate-100 group-hover:text-[#5de4bf]">{name}</h3>
                      <span className="col-start-2 row-start-3 text-xs text-slate-400 sm:col-start-3 sm:row-start-1">{scope}</span>
                      <ChevronRight size={17} aria-hidden className="col-start-3 row-start-1 text-slate-400 group-hover:text-[#5de4bf] sm:col-start-4" />
                      <p id={description} className="col-span-2 col-start-2 row-start-2 text-sm leading-relaxed text-slate-300">{desc}</p>
                    </Link>
                    {href === '/tools/leak-test' && (
                      <div className="flex flex-wrap gap-2 pb-3 pl-12 pr-4 sm:pl-14">
                        {results.map(({ id, label }) => (
                          <Link
                            key={id}
                            href={href + '#' + id}
                            prefetch={false}
                            aria-label={'Go to ' + label + ' result'}
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#303c4e] px-2.5 text-xs font-medium text-slate-200 hover:border-emerald-300/60 hover:text-[#5de4bf] focus-visible:outline-2 focus-visible:outline-emerald-300"
                          >
                            {label} <ArrowUpRight aria-hidden size={13} />
                          </Link>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </nav>

      <Link className="inline-flex min-h-11 items-center gap-2 text-sm text-[#5de4bf] underline-offset-4 hover:underline" href="/knowledge/privacy">
        Check data sharing and report retention <ChevronRight size={15} aria-hidden />
      </Link>
    </div>
  );
}
