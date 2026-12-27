import type { Metadata } from 'next';
import Link from 'next/link';
import { ScanDashboard } from '@/components/sections/scan-dashboard';
import { SITE_URL } from '@/lib/env.server';
import { brand, guide, homeTitle, overview, updated } from '@/lib/scan-guide';

const home = SITE_URL + '/';
const description = 'Check this browser’s fingerprint and trust score, or explore a demo without saving a scan. Learn who can access a report before you start.';

export const metadata: Metadata = {
  title: { absolute: homeTitle },
  description,
  alternates: { canonical: home, types: { 'text/markdown': '/index.md' } },
  openGraph: { title: homeTitle, siteName: brand, type: 'website', url: home, description },
  twitter: { card: 'summary', title: homeTitle, description }
};

const publisher = { '@id': home + '#publisher' };
const website = { '@id': home + '#website' };
const application = { '@id': home + '#application' };
const schema = {
  '@context': 'https://schema.org',
  '@graph': [
    { ...publisher, '@type': 'Organization', name: brand, url: home, logo: home + 'favicon.svg' },
    { ...website, '@type': 'WebSite', name: brand, url: home, publisher },
    { ...application, '@type': 'WebApplication', name: brand, url: home, publisher,
      applicationCategory: 'SecurityApplication', operatingSystem: 'Any', description },
    { '@id': home + '#page', '@type': 'WebPage', name: homeTitle, url: home,
      isPartOf: website, publisher, mainEntity: application, dateModified: updated }
  ]
};

export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />
      <header className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">Browser Fingerprint &amp; Trust Score</h1>
        <p className="max-w-3xl leading-relaxed text-zinc-300">{overview}</p>
      </header>
      <noscript>
        <p>Live scans and interactive demos require JavaScript. Read the guide below or open the <a href="/index.md" className="underline">Markdown guide</a>.</p>
      </noscript>
      <ScanDashboard />
      <section aria-labelledby="guide" className="border-t border-zinc-800 pt-7">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="guide" className="text-2xl font-semibold">Browser fingerprint guide</h2>
          <a href="/index.md" className="text-sm text-emerald-300 underline underline-offset-4" type="text/markdown">Read as Markdown</a>
        </div>
        <div className="grid gap-x-12 gap-y-6 sm:grid-cols-2">
          {guide.map(({ title, text }) => (
            <div key={title}>
              <h3 className="mb-2 font-semibold text-zinc-100">{title}</h3>
              <p className="text-sm leading-relaxed text-zinc-300">{text}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 flex flex-wrap gap-4 text-sm text-zinc-400">
          <Link className="underline" href="/knowledge/privacy">Privacy and report access</Link>
          <span>Guide updated <time dateTime={updated}>28 December 2026</time></span>
        </p>
      </section>
    </div>
  );
}
