import Link from 'next/link';
import { Fingerprint } from 'lucide-react';

const sections = {
  network: { title: 'Network report', shows: ['Your IP address, provider and approximate location', 'Whether WebRTC shows a different address', 'Proxy, VPN and Tor listings', 'HTTP and TLS versions'] },
  hardware: { title: 'Hardware report', shows: ['Graphics card and driver name', 'Screen size, CPU threads and memory', 'Canvas hash', 'Values your browser hides'] },
  software: { title: 'Browser report', shows: ['Time zone and language list', 'Installed font hash', 'Browser and system version', 'How they fit your IP location'] },
  consistency: { title: 'Consistency report', shows: ['Time zone compared with the IP location', 'Languages compared with the IP country', 'Graphics card compared with the reported system'] }
} as const;

/** A direct visit without a result still explains the page and leads to the scan. */
export function NoReport({ section, failed }: { section: keyof typeof sections; failed?: boolean }) {
  const { title, shows } = sections[section];
  return (
    <div role={failed ? 'alert' : 'status'} aria-label={failed ? 'Live report unavailable' : 'No scan data'}
      className="rounded-2xl border border-zinc-800 bg-[#101013] p-5 sm:p-8">
      <h1 className="text-2xl font-semibold text-zinc-50 sm:text-3xl">{title}</h1>
      <p className="mt-3 text-zinc-300">
        {failed ? 'Live report unavailable. No sample data was substituted.' : 'This page fills in after you scan this browser. There is no result in this tab yet.'}
      </p>
      <h2 className="mt-6 font-semibold text-zinc-100">What you will see</h2>
      <ul className="mt-2 list-disc space-y-1.5 pl-5 text-zinc-300 marker:text-emerald-400">
        {shows.map(text => <li key={text}>{text}</li>)}
      </ul>
      <p className="mt-6 text-sm text-zinc-400">The dashboard explains what a scan sends before you start it. Nothing is saved unless you create a share link.</p>
      <Link href="/" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg bg-emerald-400 px-5 text-sm font-semibold text-zinc-950 hover:bg-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200">
        <Fingerprint size={17} aria-hidden />Go to Dashboard
      </Link>
    </div>
  );
}
