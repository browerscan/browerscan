import Link from 'next/link';
import { scanNotice } from '@/lib/scan-guide';

export function ScanNotice() {
  return (
    <p className="max-w-3xl text-[13px] leading-5 sm:text-sm text-zinc-300">
      {scanNotice}{' '}
      <Link href="/knowledge/privacy" className="text-emerald-300 underline underline-offset-4">
        How reports are shared and kept
      </Link>
    </p>
  );
}
