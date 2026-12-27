import Link from 'next/link';
import { scanNotice } from '@/lib/scan-guide';

export function ScanNotice() {
  return (
    <p className="my-3 max-w-2xl text-sm leading-relaxed text-zinc-300">
      {scanNotice}{' '}
      <Link href="/knowledge/privacy" className="text-emerald-300 underline underline-offset-4">
        How reports are shared and kept
      </Link>
    </p>
  );
}
