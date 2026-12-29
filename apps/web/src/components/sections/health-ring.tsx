import { Fingerprint } from 'lucide-react';
import type { ScanReport } from '@browserscan/types';

type Props = { score?: ScanReport['score']; scanning: boolean; gaps: number };

/** A fingerprint marks an idle check. A numeric arc only represents a finished measurement. */
export function HealthRing({ score, scanning, gaps }: Props) {
  const color = !score ? '#5de4bf' : score.total < 60 ? '#ff838e' : score.total < 85 || gaps ? '#ffc179' : '#5de4bf';
  const label = score && (gaps && score.total >= 85 ? 'Incomplete' : score.verdict);

  return (
    <div role={score ? 'region' : undefined} aria-label={score ? 'Trust score visualization' : undefined}
      className="relative grid aspect-square w-[88px] shrink-0 place-items-center self-center sm:w-[136px] xl:w-[158px]" style={{ color }}>
      <svg aria-hidden="true" viewBox="0 0 160 160" className="absolute inset-0 h-full w-full fill-none">
        <circle cx="80" cy="80" r="74" pathLength={120} stroke="currentColor" strokeWidth="4" strokeDasharray="0.3 1.7" opacity=".48" />
        <circle cx="80" cy="80" r="65" stroke="#263747" strokeWidth="7" />
        <circle cx="80" cy="80" r="65" pathLength={100} stroke="currentColor" strokeWidth={score ? 7 : 2.5}
          strokeDasharray={score ? `${score.total} 100` : '4 2.25'} strokeLinecap="round"
          transform="rotate(-90 80 80)" className={scanning ? 'origin-center motion-safe:animate-spin' : ''} />
        <circle cx="80" cy="80" r="56" stroke="currentColor" opacity=".13" />
      </svg>
      {score ? (
        <div className="relative text-center" role="img" aria-label={`Trust score: ${score.total} out of 100, grade ${score.grade}, verdict: ${label}`}>
          <strong className="block text-[26px] font-semibold leading-none tracking-tight tabular-nums sm:text-[44px]">{score.total}</strong>
          <span className="mt-1 block text-[10px] font-medium uppercase tracking-widest sm:text-xs">Grade {score.grade}</span>
        </div>
      ) : <Fingerprint aria-hidden="true" className="h-[43%] w-[43%]" strokeWidth={1.35} />}
    </div>
  );
}
