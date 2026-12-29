'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { Suspense } from 'react';
import type { ScanReport } from '@browserscan/types';
import { PrintReportButton } from '@/components/sections/print-report-button';
import { ReportLinkView } from '@/components/sections/report-link-view';
import { printGuide, printGuideUpdated } from '@/lib/print-guide';
import { useLiveReport } from '@/lib/use-live-report';

export default function PdfGenPage() {
  return (
    <Suspense fallback={<PrintGuide />}>
      <ReportLinkView><CurrentTabPrintGuide /></ReportLinkView>
    </Suspense>
  );
}

function CurrentTabPrintGuide() {
  const { data: report } = useLiveReport();
  return <PrintGuide report={report} />;
}

function PrintGuide({ report }: { report?: ScanReport }) {
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      {/* Header */}
      <div>
        <Link href="/tools" className="text-xs text-zinc-500 hover:text-zinc-400">← Back to Tools</Link>
        <p className="mt-4 text-xs uppercase tracking-[0.4em] text-zinc-500">BrowserScan Tools</p>
        <h1 className="text-3xl font-semibold text-zinc-50">PDF Report Generator</h1>
        <p className="mt-2 text-sm text-zinc-400">Guidance updated <time dateTime={printGuideUpdated}>{printGuideUpdated}</time></p>
        <p className="mt-3 leading-relaxed text-zinc-300">{printGuide.session}</p>
      </div>

      {!report && (
        <section aria-labelledby="report-needed" className="space-y-3 rounded-2xl border border-zinc-700 bg-zinc-900/60 p-6">
          <h2 id="report-needed" className="text-xl font-semibold">No live report in this tab</h2>
          <p className="max-w-2xl text-sm leading-relaxed text-zinc-300">
            {printGuide.prerequisite} Review the privacy notice before deciding whether to start a live scan.
            An empty tab does not mean a saved report was deleted.
          </p>
          <Link href="/" className="inline-flex min-h-11 items-center rounded-lg bg-emerald-300 px-4 font-semibold text-zinc-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
            Review scan options
          </Link>
        </section>
      )}

      {/* Report Preview Card */}
      {report && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-zinc-800/80 bg-gradient-to-br from-zinc-950/80 to-zinc-900/40 p-6"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs text-zinc-500">Current Scan Report</p>
            </div>
            <div className="text-right">
              <p className="text-4xl font-bold text-zinc-100">{report.score.total}</p>
              <p className={`text-sm font-medium ${
                report.score.grade.startsWith('A') ? 'text-emerald-400' :
                report.score.grade.startsWith('B') ? 'text-sky-400' :
                report.score.grade.startsWith('C') ? 'text-amber-400' : 'text-rose-400'
              }`}>
                Grade {report.score.grade}
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-black/30 p-4">
              <p className="text-xs text-zinc-500">Identity</p>
              <p className="mt-1 font-mono text-xs text-zinc-300 truncate">{report.identity.ip}</p>
              <p className="text-xs text-zinc-500 truncate">{report.identity.browser}</p>
            </div>
            <div className="rounded-xl bg-black/30 p-4">
              <p className="text-xs text-zinc-500">Location</p>
              <p className="mt-1 text-sm text-zinc-300">{report.identity.location}</p>
            </div>
            <div className="rounded-xl bg-black/30 p-4">
              <p className="text-xs text-zinc-500">Timestamp</p>
              <p className="mt-1 text-sm text-zinc-300">
                {new Date(report.meta.timestamp * 1000).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <p id="print-note" className="text-sm text-zinc-300">
              This tab prepares the print view locally. It includes your IP address and browser
              fingerprint. Keep the file private.
            </p>
            <PrintReportButton
              report={report}
              describedBy="print-note"
              className="min-h-11 rounded-xl border border-sky-500/40 bg-sky-500/10 px-5 py-3 text-sm font-medium text-sky-300 hover:bg-sky-500/20"
            >
              Generate PDF Report
            </PrintReportButton>
          </div>
        </motion.div>
      )}

      <section className="space-y-3 text-zinc-300">
        <h2 className="text-xl font-semibold text-zinc-100">How to save a PDF</h2>
        <p className="leading-relaxed">{printGuide.save}</p>
        <p className="leading-relaxed">If the print view does not open, allow a new tab for this site and try again from the original tab.</p>
      </section>
      <section className="space-y-3 border-t border-zinc-800 pt-6 leading-relaxed text-zinc-300">
        <h2 className="text-xl font-semibold text-zinc-100">What stays on the server?</h2>
        <p>{printGuide.local}</p>
        <p>{printGuide.original}</p>
        <p>{printGuide.deletion}</p>
        <p>{printGuide.privacy}</p>
        <p className="flex flex-wrap gap-x-5 text-emerald-300">
          <Link href="/knowledge/privacy" className="inline-flex min-h-11 items-center underline">Privacy and report access</Link>
          <a href="/index.md" className="inline-flex min-h-11 items-center underline">Read the Markdown guide</a>
        </p>
      </section>
    </div>
  );
}
