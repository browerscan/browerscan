import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: { canonical: '/knowledge/privacy' },
  title: 'Scan privacy and report access',
  description: 'What BrowserScan sends, who can read a report and what happens when you clear browser data.'
};

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-9 px-4 py-10 text-base leading-relaxed text-zinc-300">
      <header className="space-y-3">
        <Link href="/knowledge" className="text-sm text-zinc-400 hover:text-zinc-100">
          ← Back to Knowledge Base
        </Link>
        <h1 className="text-4xl font-semibold text-zinc-50">Scan privacy and report access</h1>
        <p>
          Open a demo instead of starting a live scan if you only want to see how a report works.
          Cloudflare hosts BrowserScan and receives your IP address, request headers and the pages
          you visit. Opening the dashboard does not request a saved report or start a scan.
        </p>
      </header>
      <section className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-5">
        <h2 className="text-xl font-semibold text-zinc-100">Who can read a report?</h2>
        <p>
          Anyone with the report ID can read the full report without signing in. Treat links,
          printouts and screenshots containing the ID as private. Someone using the same public IP,
          including a shared office network or VPN exit, may still access the latest report through the existing IP-based lookup.
        </p>
        <p>
          Automatic deletion is unconfirmed. Reports, links and saved printouts may remain
          available until removed. Clearing browser data does not delete server records or revoke
          access. There is no self-service deletion.
        </p>
        <p>
          For privacy questions, <a className="underline" href="mailto:Privacy@BrowserScan.org">contact BrowserScan</a>.
          Leave out report IDs and links. We cannot confirm a deletion deadline.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-zinc-100">What a live scan saves</h2>
        <p>
          Starting a scan creates a record in Cloudflare D1 with the time, country and plain-text
          IP address. An interrupted scan can leave this record behind. A completed report includes
          your IP, approximate location, network, browser and operating system, connection details,
          consistency checks and score.
        </p>
        <p>
          The browser sends screen and hardware readings, language and time zone settings, plugin
          names, automation indicators, WebRTC address candidates and rendering, font and audio
          fingerprints. Reports include fingerprint values, available media device counts and any
          address identified as a WebRTC leak. FingerprintJS also computes a visitor ID locally.
        </p>
        <p>
          The dashboard and PDF tool prepare a print view in your browser from the current scan.
          They do not fetch the report again or save a new server copy. Older print links read
          the saved scan on demand. Earlier versions saved separate HTML copies in Cloudflare R2.
          Removal of those copies is unconfirmed. Files you save stay on your device.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-zinc-100">Network checks and tools</h2>
        <p>
          IPBot or the fallback service ipinfo.io can receive the address being checked.
          Google and Cloudflare STUN servers receive your IP during WebRTC checks.
          Opening the leak test can also contact ipify to check IPv6.
        </p>
        <p>
          The IP lookup cache uses the address and result. Its configured lifetimes are 24 hours
          for standard IPBot results, one hour for high-risk results and 15 minutes for ipinfo.io.
          Rate limits can keep your IP, request path and count for about two minutes.
          These settings do not determine how long providers keep their own logs.
        </p>
        <p>
          The behavior lab can send pointer movements, timing and keys pressed while recording.
          Avoid typing sensitive information. Lab summaries can include a hash of your IP in D1.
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
