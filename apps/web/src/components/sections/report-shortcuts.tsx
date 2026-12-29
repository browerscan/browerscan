import { ArrowDown, CircleHelp, CircleAlert, CircleDashed, Layers3 } from 'lucide-react';
import type { SignalRow } from '@/lib/signal-rows';
import type { SignalFilter } from './signal-summary';

type Props = { rows: SignalRow[]; onShow: (filter: SignalFilter) => void };

function explainScore() {
  const heading = document.getElementById('findings-heading');
  heading?.focus({ preventScroll: true });
  heading?.scrollIntoView({ block: 'start' });
}

export function ReportShortcuts({ rows, onShow }: Props) {
  const choices = [
    { filter: 'all', label: 'All signals', icon: Layers3, tone: 'text-slate-200' },
    { filter: 'attention', label: 'Review', icon: CircleAlert, tone: 'text-amber-300' },
    { filter: 'unknown', label: 'Unverified', icon: CircleDashed, tone: 'text-sky-300' }
  ] as const;
  return (
    <div role="group" aria-label="Jump to results"
      className="grid grid-cols-2 border-t border-white/10 bg-black/20 text-xs font-medium sm:flex sm:items-center sm:px-2 sm:text-[13px]">
      {choices.map(({ filter, label, icon: Icon, tone }) => {
        const count = filter === 'all' ? rows.length : rows.filter(row => row.status === filter).length;
        return (
          <button key={filter} type="button" onClick={() => onShow(filter)} aria-controls="signals"
            className={`flex min-h-12 items-center justify-center gap-1.5 px-1 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 sm:gap-2 sm:px-4 ${tone}`}>
            <Icon size={15} aria-hidden />{label}
            <span className="rounded-md bg-white/[.065] px-1.5 py-0.5 font-mono text-xs">{count}</span>
          </button>
        );
      })}
      <button type="button" aria-controls="findings-heading" onClick={explainScore}
        className="inline-flex min-h-12 items-center justify-center gap-1.5 px-1 text-emerald-300 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 sm:ml-auto sm:px-4">
        <CircleHelp size={15} aria-hidden />Why this score<ArrowDown className="hidden sm:inline" size={14} aria-hidden />
      </button>
    </div>
  );
}
