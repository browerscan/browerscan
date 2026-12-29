'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ScanTrend } from './scan-trend';
import { systemTools } from '@/lib/system-tools';
import { usePathname } from 'next/navigation';
import {
  CodeXml, Clock3, FileCode2, Fingerprint, Layers3, Monitor, ScanFace, Shield, AudioLines, BookOpen, Bot, Box, Braces, Cable, ChevronDown, Cookie, Cpu, FileDown, Github,
  Globe2, LayoutDashboard, ListChecks, LockKeyhole, Menu, MousePointerClick, Network,
  Palette, Radio, Search, Server, ShieldCheck, Type, X, type LucideIcon
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ReportNavigationLink } from './report-navigation-link';

type Destination = { label: string; href: string; icon: LucideIcon; keywords: string };
type Group = { title: string; icon: LucideIcon; color: string; href?: string; items: Destination[] };

const systemIcons = { javascript: CodeXml, 'client-hints': ScanFace, features: Layers3, 'do-not-track': Shield, timezone: Clock3 };

const dashboard: Destination = { label: 'Dashboard', href: '/', icon: LayoutDashboard, keywords: 'home score live scan compare' };
const groups: Group[] = [
  {
    title: 'Network & IP', icon: Network, color: 'text-sky-400', href: '/tools',
    items: [
      { label: 'IP Lookup', href: '/tools/ip-lookup', icon: Globe2, keywords: 'address location isp asn reputation' },
      { label: 'WebRTC leak', href: '/tools/leak-test#webrtc', icon: Radio, keywords: 'ice stun vpn webrtc leak test' },
      { label: 'DNS leak test', href: '/tools/leak-test#dns', icon: Server, keywords: 'resolvers vpn dns' },
      { label: 'HTTP Headers', href: '/tools/headers', icon: FileCode2, keywords: 'request http accept user agent' },
      { label: 'IPv6 connectivity', href: '/tools/leak-test#ipv6', icon: Network, keywords: 'leak test ip address' },
      { label: 'Network exposure', href: '/tools/port-scan', icon: Cable, keywords: 'hosting proxy tor vpn port risk' }
    ]
  },
  {
    title: 'Browser & system', icon: Monitor, color: 'text-violet-400', href: '/tools#system',
    items: [
      ...systemTools.map(({ id, title, description }) => ({
        label: title, href: '/tools/system/' + id, icon: systemIcons[id], keywords: id + ' ' + description
      })),
      { label: 'Cookie analyzer', href: '/tools/cookie-check', icon: Cookie, keywords: 'storage cookies' }
    ]
  },
  {
    title: 'Fingerprinting', icon: Fingerprint, color: 'text-amber-400',
    items: [
      { label: 'Canvas', href: '/#canvas', icon: Palette, keywords: 'graphics rendering local test' },
      { label: 'WebGL', href: '/#webgl', icon: Box, keywords: 'gpu graphics rendering local test' },
      { label: 'Audio', href: '/#audio', icon: AudioLines, keywords: 'sound local test' },
      { label: 'Fonts', href: '/#fonts', icon: Type, keywords: 'typeface local test' }
    ]
  },
  {
    title: 'Deep Report', icon: ListChecks, color: 'text-cyan-400', href: '/report',
    items: [
      { label: 'Network signals', href: '/report/network', icon: Network, keywords: 'ip address tls http proxy vpn' },
      { label: 'Hardware & GPU', href: '/report/hardware', icon: Cpu, keywords: 'fingerprint screen cpu' },
      { label: 'Software & fonts', href: '/report/software', icon: Braces, keywords: 'browser user agent system time zone timezone languages' },
      { label: 'Consistency', href: '/report/consistency', icon: ListChecks, keywords: 'checks mismatch' },
      { label: 'Export', href: '/tools/pdf-gen', icon: FileDown, keywords: 'save print pdf report' }
    ]
  },
  {
    title: 'Lab', icon: Bot, color: 'text-rose-400', href: '/simulation',
    items: [
      { label: 'reCAPTCHA', href: '/simulation/recaptcha', icon: Bot, keywords: 'simulation bot score' },
      { label: 'Turnstile', href: '/simulation/turnstile', icon: ShieldCheck, keywords: 'simulation cloudflare challenge captcha' },
      { label: 'Behavior analysis', href: '/simulation/behavior', icon: MousePointerClick, keywords: 'simulation bot keyboard pointer mouse' }
    ]
  },
  {
    title: 'Docs', icon: BookOpen, color: 'text-emerald-400', href: '/knowledge',
    items: [
      { label: 'Methodology', href: '/knowledge/methodology', icon: BookOpen, keywords: 'guide score scoring checks' },
      { label: 'Privacy policy', href: '/knowledge/privacy', icon: LockKeyhole, keywords: 'reports storage retention sharing' }
    ]
  }
];

const desktopQuery = '(min-width: 1024px)';
function subscribeToWidth(notify: () => void) {
  const query = window.matchMedia(desktopQuery);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}

function subscribeToHash(notify: () => void) {
  window.addEventListener('hashchange', notify);
  window.addEventListener('popstate', notify);
  return () => {
    window.removeEventListener('hashchange', notify);
    window.removeEventListener('popstate', notify);
  };
}

const focus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#5de4bf]';
const control = cn('inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-white/5 hover:text-white', focus);

export function Header() {
  const pathname = usePathname();
  const desktop = useSyncExternalStore(subscribeToWidth, () => window.matchMedia(desktopQuery).matches, () => true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set(groups.filter(g => ['Lab', 'Deep Report', 'Docs'].includes(g.title) && !pathname.startsWith(g.href!)).map(g => g.title)));
  const fragment = useSyncExternalStore(subscribeToHash, () => window.location.hash, () => '');
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const nav = useRef<HTMLElement>(null);

  function closeMenu() {
    setMenuOpen(false);
    setQuery('');
  }

  function openSearch() {
    if (!window.matchMedia(desktopQuery).matches) setMenuOpen(true);
    requestAnimationFrame(() => search.current?.focus());
  }

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.key !== '/' || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [role="dialog"]'))) return;
      event.preventDefault();
      openSearch();
    }

    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);

  const words = query.trim().toLowerCase().split(/\s+/);
  const matches = (item: Destination, title = '') => {
    const haystack = [item.label, item.keywords, title].join(' ').toLowerCase();
    return words.every(word => haystack.includes(word));
  };
  const filtered = groups.map(group => ({ ...group, items: group.items.filter(item => matches(item, group.title)) }))
    .filter(group => group.items.length > 0);
  const showDashboard = matches(dashboard);
  const hashTarget = pathname + fragment;
  const active = fragment && groups.some(group => group.items.some(item => item.href === hashTarget))
    ? hashTarget : pathname === '/tools/leak-test' ? '/tools/leak-test#webrtc' : pathname;

  function destination({ label, href, icon: Icon }: Destination) {
    const current = active === href;
    const samePage = href.startsWith(pathname + '#');
    const node = (
      <>
        <Icon aria-hidden size={16} strokeWidth={1.75} className={current ? 'text-[#c5abff]' : 'text-[#7989a1]'} />
        {label === 'Export' && !desktop ? 'Export PDF Report' : label}
      </>
    );
    const className = cn(
      'rail-item relative flex min-h-11 items-center gap-3 overflow-hidden rounded-[10px] border border-transparent px-3 text-[14px] tracking-[-0.01em] transition-colors lg:min-h-9', focus,
      current ? 'rail-current font-medium text-white' : 'text-[#a6b3c8] hover:bg-white/[.045] hover:text-white'
    );
    // Native fragment changes on the same page keep unsaved readings in memory.
    if (samePage) return (
      <a key={href} href={href} className={className} data-destination="" aria-current={current ? 'location' : undefined} onClick={closeMenu}>
        {node}
      </a>
    );
    return (
      <ReportNavigationLink
        key={href} data-destination="" href={href} prefetch={false} aria-current={current ? 'page' : undefined}
        onClick={closeMenu}
        className={className}
      >
        {node}
      </ReportNavigationLink>
    );
  }

  return (
    <header
      className="sticky top-0 z-50 border-b border-white/[.085] bg-[#090c13] text-slate-100 lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-[252px] lg:flex-col lg:border-b-0 lg:border-r"
      onKeyDown={event => {
        if (event.key !== 'Escape') return;
        if (menuOpen) {
          closeMenu();
          trigger.current?.focus();
        } else if (query) {
          setQuery('');
          search.current?.focus();
        }
      }}
      onBlur={event => {
        if (menuOpen && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) closeMenu();
      }}
    >
      <a
        href="#main-content"
        className="fixed left-3 top-3 z-[100] inline-flex min-h-11 -translate-y-[160%] items-center rounded-lg bg-emerald-300 px-4 text-sm font-semibold text-zinc-950 shadow-lg focus:translate-y-0 active:translate-y-0 focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-white"
        onClick={event => {
          const main = document.getElementById('main-content');
          if (!main) return;
          closeMenu();
          main.focus({ preventScroll: true });
          if (window.location.hash === event.currentTarget.hash) {
            event.preventDefault();
            main.scrollIntoView({ block: 'start' });
          }
        }}
      >
        Skip to main content
      </a>
      <div className="flex h-[60px] shrink-0 items-center justify-between px-3 lg:h-[68px] lg:border-b lg:border-white/[.085] lg:px-4">
        <Link href="/" onClick={closeMenu} aria-label="BrowserScan.org" className={cn('inline-flex min-h-11 items-center gap-2 rounded-lg text-[18px] font-bold tracking-[-0.045em] text-white', focus)}>
          <span className="rail-brand grid size-9 shrink-0 place-items-center rounded-[13px]"><Fingerprint size={24} strokeWidth={1.85} aria-hidden /></span>
          <span>BrowserScan<span className="text-[#b995ff]">.org</span></span>
        </Link>
        <a aria-label="View source on GitHub" href="https://github.com/browerscan/browerscan" target="_blank" rel="noreferrer" className={cn(control, 'hidden lg:inline-flex')}>
          <Github size={17} aria-hidden />
        </a>
        <div className="flex lg:hidden">
          <button type="button" aria-label="Search tests" className={control} onClick={openSearch}><Search size={19} aria-hidden /></button>
          <button
            type="button" ref={trigger} onClick={() => menuOpen ? closeMenu() : setMenuOpen(true)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen}
            aria-controls={menuOpen ? 'test-navigation' : undefined} className={control}
          >
            {menuOpen ? <X size={21} aria-hidden /> : <Menu size={21} aria-hidden />}
          </button>
        </div>
      </div>
      {(desktop || menuOpen) && (
        <div className={cn(
          'absolute inset-x-0 top-full max-h-[calc(100dvh-61px)] min-h-0 flex-col border-y border-white/[.085] bg-[#090c13] lg:static lg:flex lg:flex-1 lg:border-y-0',
          menuOpen ? 'flex' : 'hidden'
        )}>
          <div className="mx-3 my-3 flex shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-white/[.035] px-3 text-slate-400 shadow-inner focus-within:border-violet-400">
            <Search size={16} aria-hidden />
            <input
              ref={search} type="search" value={query} onChange={event => {
                setQuery(event.target.value);
                nav.current?.scrollTo(0, 0);
              }}
              onKeyDown={event => {
                if (event.key === 'Enter' || event.key === 'ArrowDown') {
                  const first = nav.current?.querySelector<HTMLAnchorElement>('a[data-destination]');
                  if (!first) return;
                  event.preventDefault();
                  if (event.key === 'Enter' && query.trim()) first.click();
                  else first.focus();
                }
              }}
              autoComplete="off" spellCheck={false} aria-label="Search tests" placeholder="Search tests" aria-keyshortcuts="/"
              className="h-11 min-w-0 flex-1 bg-transparent text-base text-white outline-none placeholder:text-slate-400 lg:h-9 lg:text-[13px] [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button type="button" aria-label="Clear search" className={cn(control, '-mr-2 lg:size-9')} onClick={() => { setQuery(''); search.current?.focus(); }}>
                <X size={16} aria-hidden />
              </button>
            ) : <kbd aria-hidden="true" className="hidden rounded border border-[#344155] px-1.5 font-mono text-xs lg:block">/</kbd>}
          </div>
          <nav ref={nav} id="test-navigation" aria-label="Browser tests" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4 [scrollbar-width:thin] [scrollbar-color:#2c3342_transparent]">
            {showDashboard && destination(dashboard)}
            {filtered.map(({ title, href, items, icon: GroupIcon, color }) => {
              const expanded = !!query.trim() || !collapsed.has(title);
              const groupLabel = cn('flex min-h-11 flex-1 items-center gap-2 rounded-lg pl-2.5 text-[11px] font-bold uppercase tracking-[0.135em] lg:min-h-9', pathname === href ? 'text-[#5de4bf]' : 'text-slate-400');
              return (
                <div key={title} className="mt-2">
                  <div className="flex items-center gap-1">
                    {href ? (
                      <ReportNavigationLink href={href} prefetch={false} onClick={closeMenu} aria-current={pathname === href ? 'page' : undefined}
                        className={cn(groupLabel, focus, 'hover:bg-white/5 hover:text-white')}>
                        <GroupIcon size={15} aria-hidden className={color} />{title}
                      </ReportNavigationLink>
                    ) : <span className={groupLabel}><GroupIcon size={15} aria-hidden className={color} />{title}</span>}
                    {!query.trim() && (
                      <button type="button" aria-label={`${expanded ? 'Collapse' : 'Expand'} ${title}`} aria-expanded={expanded}
                        className={cn(control, 'lg:size-8')}
                        onClick={() => {
                          const next = new Set(collapsed);
                          if (expanded) next.add(title);
                          else next.delete(title);
                          setCollapsed(next);
                        }}>
                        <ChevronDown size={15} aria-hidden className={expanded ? '' : '-rotate-90'} />
                      </button>
                    )}
                  </div>
                  {expanded && items.map(destination)}
                </div>
              );
            })}
            {!showDashboard && !filtered.length && <p role="status" className="px-3 py-4 text-sm text-slate-300">No matches. Try a test name or clear the search.</p>}
          </nav>
          {!query.trim() && <ScanTrend />}
        </div>
      )}
    </header>
  );
}
