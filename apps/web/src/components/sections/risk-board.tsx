import { StatusDot } from '@/components/ui/status-dot';
import { cn } from '@/lib/utils';
import type { ScanReport } from '@browserscan/types';
import { riskItems } from '@/lib/network-evidence';

interface RiskBoardProps {
  report: ScanReport;
  className?: string;
}

export function RiskBoard({ report, className }: RiskBoardProps) {
  return (
    <div className={cn('space-y-4', className)}>
      <div className="rounded-2xl border border-zinc-800/80 bg-rose-500/5 p-5">
        <p className="text-xs uppercase tracking-[0.4em] text-rose-300">Risk Board</p>
        <div className="mt-4 grid gap-4">
          {riskItems(report).map((item) => (
            <div key={item.label} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/5 bg-black/30 p-3">
              <div className="min-w-0 flex-[1_1_14rem]">
                <p className="text-sm font-semibold text-zinc-200">{item.label}</p>
                <p className="text-xs text-zinc-400">{item.description}</p>
              </div>
              <div className="flex items-center gap-2 text-sm text-zinc-400">
                <StatusDot tone={item.tone} label={item.status} animated={false} />
                {item.status}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
