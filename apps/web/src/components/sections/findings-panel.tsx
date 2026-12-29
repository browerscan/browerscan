import { ChevronDown, CircleCheck, CircleHelp, OctagonAlert, TriangleAlert, Info } from 'lucide-react';
import type { ScanReport } from '@browserscan/types';
import { findings, otherChecks, type Finding, type Note } from '@/lib/findings';
import { cn } from '@/lib/utils';

const levels = {
  high: { label: 'Fix first', icon: OctagonAlert, tone: 'text-rose-300', edge: 'border-rose-500/40 bg-rose-500/5' },
  medium: { label: 'Check', icon: TriangleAlert, tone: 'text-amber-300', edge: 'border-amber-500/40 bg-amber-500/5' },
  low: { label: 'Minor', icon: Info, tone: 'text-sky-300', edge: 'border-zinc-700 bg-zinc-900/40' }
} as const;

function FindingRow({ item, open }: { item: Finding; open: boolean }) {
  const level = levels[item.severity];
  const Icon = level.icon;
  return (
    <details open={open} className={cn('group rounded-xl border', level.edge)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-start gap-3 rounded-xl p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 sm:p-4 [&::-webkit-details-marker]:hidden">
        <Icon size={20} aria-hidden className={cn('mt-0.5 shrink-0', level.tone)} />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-zinc-50">{item.title}</span>
          <span className={cn('text-sm', level.tone)}>{level.label}</span>
        </span>
        <span className="shrink-0 whitespace-nowrap font-mono text-sm text-zinc-300">
          {item.points}<span className="sr-only"> points</span>
        </span>
        <ChevronDown size={18} aria-hidden className="mt-0.5 shrink-0 text-zinc-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-4 px-3 pb-4 text-sm leading-6 text-zinc-300 sm:pl-12 sm:pr-4">
        <dl className="grid gap-2 sm:grid-cols-2">
          {item.seen.map(({ label, value }) => (
            <div key={label} className="min-w-0 rounded-lg bg-black/40 px-3 py-2">
              <dt className="text-xs text-zinc-400">{label}</dt>
              <dd className="font-mono text-zinc-100 [overflow-wrap:anywhere]">{value}</dd>
            </div>
          ))}
        </dl>
        <p>{item.why}</p>
        {item.fix.length > 0 && (
          <div>
            <h4 className="font-semibold text-zinc-100">What you can do</h4>
            <ul className="mt-1 list-disc space-y-1 pl-5 marker:text-zinc-500">
              {item.fix.map(step => <li key={step}>{step}</li>)}
            </ul>
          </div>
        )}
        {item.fine && <p className="text-zinc-400"><span className="font-medium text-zinc-200">Ignore this if</span> {item.fine.charAt(0).toLowerCase() + item.fine.slice(1)}</p>}
      </div>
    </details>
  );
}

const noteStyles = {
  review: { icon: TriangleAlert, tone: 'text-amber-300', label: 'to review without a deduction' },
  matched: { icon: CircleCheck, tone: 'text-emerald-300', label: 'matched' },
  observed: { icon: Info, tone: 'text-sky-300', label: 'observed' },
  missing: { icon: CircleHelp, tone: 'text-slate-400', label: 'unverified' }
};

function Notes({ kind, items }: { kind: keyof typeof noteStyles; items: Note[] }) {
  if (!items.length) return null;
  const { icon: Icon, tone, label } = noteStyles[kind];
  return (
    <details open={kind === 'review'} className="group min-w-0 rounded-xl border border-white/[.08] bg-black/20">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 sm:px-4 [&::-webkit-details-marker]:hidden">
        <Icon size={17} aria-hidden className={cn('shrink-0', tone)} />
        <span className="font-medium text-slate-100">{items.length} {label}</span>
        <ChevronDown size={16} aria-hidden className="ml-auto text-zinc-400 transition-transform group-open:rotate-180" />
      </summary>
      <ul className="space-y-3 px-3 pb-4 text-sm sm:px-4">
        {items.map(({ key, label, detail }) => (
          <li key={key}>
            <p className="text-slate-100">{label}</p>
            <p className="text-zinc-400 [overflow-wrap:anywhere]">{detail}</p>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function FindingsPanel({ report, headingId = 'findings-heading' }: { report: ScanReport; headingId?: string }) {
  const items = findings(report);
  const deductions = items.reduce((total, item) => total - item.points, 0);
  const showBreakdown = items.length > 0 && Math.max(0, 100 - deductions) === report.score.total;
  const { matched, review, observed, missing } = otherChecks(report);
  return (
    <section aria-labelledby={headingId} className="min-w-0 space-y-3 rounded-[18px] border border-white/[.085] bg-[#0c1019] p-4 shadow-[inset_0_1px_0_#ffffff08] sm:p-6">
      <h3 id={headingId} tabIndex={-1} className="scroll-mt-36 rounded text-xl font-semibold tracking-tight text-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-300 lg:scroll-mt-24">
        {items.length === 0 ? 'Nothing lowered your score' : items.length === 1 ? '1 thing to look at' : `${items.length} things to look at`}
      </h3>
      {showBreakdown && (
        <div className="space-y-2 pb-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] tabular-nums">
            <span className="text-slate-300">Starting score 100 <span className="mx-1 text-slate-500">·</span> <span className="text-rose-300">−{deductions} points</span></span>
            <strong className="text-slate-100">Score {report.score.total}/100</strong>
          </div>
          <div aria-hidden className="flex h-2 overflow-hidden rounded-full bg-rose-400/70">
            <span className="rounded-r-full bg-gradient-to-r from-violet-500 to-cyan-300" style={{ width: report.score.total + '%' }} />
          </div>
          {deductions > 100 && <p className="text-xs text-slate-400">The minimum score is zero.</p>}
        </div>
      )}
      {items.length === 0 && (
        <p className="text-sm leading-6 text-slate-300">
          {review.length > 0 ? 'Some readings still deserve a closer look.' : 'This score cannot establish anonymity.'}
          {' '}Unverified readings remain inconclusive.
        </p>
      )}
      <div className="space-y-2">
        {items.map((item, index) => <FindingRow key={item.code} item={item} open={index === 0} />)}
      </div>
      <div className="grid items-start gap-2 md:grid-cols-2">
        <Notes kind="review" items={review} />
        <Notes kind="matched" items={matched} />
        <Notes kind="observed" items={observed} />
        <Notes kind="missing" items={missing} />
      </div>
    </section>
  );
}
