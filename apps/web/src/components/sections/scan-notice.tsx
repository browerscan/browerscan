import Link from 'next/link';

export function ScanNotice() {
  return (
    <p className="my-3 max-w-2xl text-sm leading-relaxed text-zinc-300">
      Starting a scan saves your IP address and browser fingerprint. IP lookup and WebRTC services
      also receive your IP. Anyone with the report ID can read the full report. People sharing
      your public IP may also see the latest result. Automatic deletion is unconfirmed.
      There is no self-service deletion.{' '}
      <Link href="/knowledge/privacy" className="text-emerald-300 underline underline-offset-4">
        How reports are shared and kept
      </Link>
    </p>
  );
}
