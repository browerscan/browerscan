import Link from 'next/link';
import { scanNotice } from '@/lib/scan-guide';

export function ScanNotice() {
  return (
    <p className="max-w-2xl text-xs leading-relaxed text-[#a7b9cd]">
      {scanNotice}{' '}
      <Link href="/knowledge/privacy" className="text-[#77e3c6] underline underline-offset-4">
        How reports are shared and kept
      </Link>
    </p>
  );
}
