import Link from 'next/link';
import { printGuide, printGuideUpdated } from '@/lib/print-guide';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: { canonical: '/knowledge/privacy' },
  title: 'Scan privacy and report access',
  description: 'A live scan stays in your tab unless you create a share link. Printing uses the report in your current tab. Automatic deletion of saved reports is unconfirmed.'
};

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-9 px-4 py-10 text-base leading-relaxed text-zinc-300">
      <header className="space-y-3">
        <Link href="/knowledge" className="text-sm text-zinc-400 hover:text-zinc-100">
          ← Back to Knowledge Base
        </Link>
        <h1 className="text-4xl font-semibold text-zinc-50">Scan privacy and report access</h1>
        <p className="text-sm text-zinc-400">Guidance updated <time dateTime={printGuideUpdated}>{printGuideUpdated}</time></p>
        <p className="font-medium text-zinc-100">{printGuide.deletion}</p>
        <p>
          Cloudflare hosts BrowserScan and receives your IP address, request headers and the pages
          you visit. Opening the dashboard does not request a saved report or start a scan.
          With JavaScript enabled, the dashboard requests your public IP once from Cloudflare on
          this site. Refresh IP repeats that request. The page keeps the address, estimated exit
          country, connection protocols and broad browser labels in memory. This check does not
          contact an IP lookup provider or save a report. Hide IP conceals the dashboard address
          and saved details. It does not clear your clipboard or change a saved report.
        </p>
      </header>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-zinc-100">Local profile and fingerprint tests</h2>
        <p>
          The dashboard can display browser settings such as languages, screen size, CPU threads,
          memory and touch support using this tab. Selecting Canvas, WebGL, Audio or Fonts runs
          just that test locally. BrowserScan does not upload those individual results.
          A full scan takes a new set of readings and sends them as described below.
        </p>
        <p>
          Export JSON downloads the visible profile fields. It excludes IP addresses, fingerprint
          hashes and report IDs. The remaining device details can still identify a configuration.
        </p>
      </section>
      <section className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-5">
        <h2 className="text-xl font-semibold text-zinc-100">Who can read a report?</h2>
        <p>
          Anyone with the report ID can read the full report without signing in. Treat links,
          printouts and screenshots containing the ID as private. A link holder can read the saved
          snapshot but cannot use it to prove ownership or authorize deletion.
        </p>
        <p>
          Use your original tab or your own saved link. The latest-report address no longer returns
          a report by IP. A shared network, office or VPN can put several people behind one address.
          Opening a saved link shows a choice before loading the report. It does not replace this tab’s result.
        </p>
        <p>
          Review the access warning before sharing. Cancelling the share sheet does not copy a link.
          Closing the tab can remove your local view, but it cannot revoke a link someone already has.
        </p>
        <p>
          For privacy questions, <a className="underline" href="mailto:Privacy@BrowserScan.org">contact BrowserScan</a>.
          Leave out report IDs and links. We cannot confirm a deletion deadline.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-zinc-100">Browser, system and HTTP checks</h2>
        <p>
          The browser and system tools read JavaScript settings, basic Client Hints, feature support,
          tracking preferences and time zone details locally. They require no permissions and send
          none of the results to BrowserScan.
        </p>
        <p>
          <Link href="/tools/headers" className="text-violet-300 underline">HTTP Headers</Link> makes
          a separate request to this site only when you choose Inspect request headers. It omits
          cookies and referrer data. The response includes only selected request fields, is marked
          private and is never written to a scan report.
        </p>
        <p>The scan trend shows scores from the last five scans in this tab. It has no community data.</p>
      </section>
      <section className="space-y-3" id="printing">
        <h2 className="text-xl font-semibold text-zinc-100">Does printing save another server copy?</h2>
        <p>{printGuide.local}</p>
        <p>{printGuide.original}</p>
        <p>{printGuide.prerequisite} {printGuide.session}</p>
        <p>{printGuide.empty}</p>
        <p>{printGuide.save}</p>
        <p>{printGuide.privacy}</p>
        <p className="flex flex-wrap gap-x-5 text-emerald-300">
          <Link className="inline-flex min-h-11 items-center underline" href="/tools/pdf-gen">PDF Report Generator</Link>
          <Link className="inline-flex min-h-11 items-center underline" href="/">Review scan options</Link>
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-zinc-100">What a live scan sends and saves</h2>
        <p>
          A live scan sends the readings below to BrowserScan, which returns a result to your tab.
          No report is saved. If you create a share link, the report is stored in Cloudflare D1 under
          a new ID. Scans made before this change were saved when they ran. A saved report includes
          your IP, approximate location, network, browser and operating system, connection details,
          consistency checks and score.
        </p>
        <p>
          The browser sends screen and hardware readings, language and time zone settings,
          automation indicators, WebRTC address candidates and rendering, font and audio
          fingerprints. Reports include fingerprint values, available media device counts and any
          address identified as a WebRTC leak. The scan sends no plugin list. Stopping a scan
          cancels pending work in this tab. Requests already sent may still reach the service.
        </p>
        <p>
          You can review the last five checks in this tab and compare them without sending another
          request. A pinned baseline stays available while you compare. Clearing checks, reloading
          or closing the tab discards the local results. Links you already saved still work.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-zinc-100">Network checks and tools</h2>
        <p>
          IPBot or the fallback service ipinfo.io can receive the address being checked.
          If WebRTC shows a different public address, that address is looked up too.
          Google and Cloudflare STUN servers receive your IP during WebRTC checks.
          Opening the leak test can also contact ipify to check IPv6.
        </p>
        <p>
          The leak test makes your browser look up six names that exist only for that test. Our DNS server
          sees the address of the resolver that asks, which is usually your provider, VPN or a public DNS
          service. The address is looked up with the providers above and kept in memory for up to ten
          minutes. It is not written to a database.
        </p>
        <p>
          The IP lookup cache uses the address and result. Its configured lifetimes are 24 hours
          for standard IPBot results, one hour for high-risk results and 15 minutes for ipinfo.io.
          Rate limits can keep your IP, request path and count for about two minutes.
          These settings do not determine how long providers keep their own logs.
        </p>
        <p>
          In the behavior lab, Run Server Analysis sends recorded events, which can include pointer
          movements, scrolls, timing and keys pressed. Avoid typing sensitive information.
          BrowserScan can save a summary including the session ID, time, scores, event count
          and a hash of your IP in D1. The page shows the current analysis only.
          A shared IP cannot prove ownership, so the history address returns an empty list.
          Resetting the display or seeing an empty list does not mean records were deleted.
        </p>
        <p>
          Turnstile sends a verification token and your IP to Cloudflare.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-zinc-100">Optional AI chat</h2>
        <p>
          When you send a question, OpenRouter and its model provider receive your text and up to
          20 recent messages. BrowserScan does not attach a report or its ID. Leave out personal
          details, report links and fingerprint data. Providers apply their own retention policies.
        </p>
      </section>
      <Link href="/" className="inline-block text-emerald-300 underline underline-offset-4">Compare a live scan and a demo</Link>
    </article>
  );
}
