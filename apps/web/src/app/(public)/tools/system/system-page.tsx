import Link from 'next/link';
import { ArrowLeft, ArrowRight, Monitor } from 'lucide-react';
import { SystemInspector } from '@/components/sections/system-inspector';
import { systemTools } from '@/lib/system-tools';

type Section = typeof systemTools[number]['id'];

export function toolMetadata(section: Section) {
  const item = systemTools.find(tool => tool.id === section)!;
  return {
    title: item.title + ' — BrowserScan',
    description: item.description,
    alternates: { canonical: '/tools/system/' + item.id }
  };
}

export function SystemPage({ section }: { section: Section }) {
  const item = systemTools.find(tool => tool.id === section)!;
  return (
    <article className="mx-auto w-full max-w-5xl space-y-6 px-4 pb-12 pt-4 sm:px-7 sm:pt-7">
      <Link href="/tools" className="inline-flex min-h-11 items-center gap-2 text-sm text-slate-400 hover:text-white">
        <ArrowLeft size={15} aria-hidden /> All tools
      </Link>
      <header className="space-y-3">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.16em] text-violet-300">
          <Monitor aria-hidden size={16} />Browser &amp; system
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">{item.title}</h1>
        <p className="max-w-2xl text-sm leading-6 text-slate-300">{item.description}</p>
      </header>
      <SystemInspector key={item.id} section={item.id} />
      <nav aria-label="Other system checks" className="grid gap-x-5 divide-y divide-white/10 border-y border-white/10 sm:grid-cols-2 sm:divide-y-0">
        {systemTools.filter(tool => tool.id !== item.id).map(tool => (
          <Link key={tool.id} href={'/tools/system/' + tool.id} prefetch={false}
            className="flex min-h-12 items-center justify-between gap-2 text-sm text-slate-300 hover:text-violet-200">
            {tool.title}<ArrowRight size={15} aria-hidden />
          </Link>
        ))}
      </nav>
    </article>
  );
}
