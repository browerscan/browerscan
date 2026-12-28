'use client';

import { useState } from 'react';
import { Copy } from 'lucide-react';
import type { ScanReport } from '@browserscan/types';
import { supportSummary } from '@/lib/support-summary';

/** A short text for a forum or support ticket, without addresses, hashes or report IDs. */
export function CopySummary({ report, className }: { report: ScanReport; className: string }) {
  const [manual, setManual] = useState('');
  const [status, setStatus] = useState('');
  async function copy() {
    const text = supportSummary(report);
    try {
      await navigator.clipboard.writeText(text);
      setManual('');
      setStatus('Summary copied. It has no IP address or fingerprint values.');
    } catch {
      setManual(text);
      setStatus('Clipboard access is unavailable. Select the text to copy it.');
    }
  }
  return (
    <div className="space-y-2">
      <button type="button" className={className} onClick={copy}>
        Copy summary
        <Copy size={16} aria-hidden className="text-zinc-400" />
      </button>
      <p role="status" className="text-sm text-emerald-300 empty:hidden">{status}</p>
      {manual && <textarea readOnly aria-label="Report summary" rows={8} value={manual} onFocus={e => e.target.select()} className="w-full rounded-lg bg-black p-3 font-mono text-sm" />}
    </div>
  );
}
