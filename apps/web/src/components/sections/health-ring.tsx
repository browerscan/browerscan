import { Fingerprint, ScanLine } from 'lucide-react';
import type { ScanReport } from '@browserscan/types';

type Props = { score?: ScanReport['score']; scanning: boolean; gaps: number };

// The 270° sweep leaves a quiet baseline for the score caption. Idle has no numeric progress.
export function HealthRing({ score, scanning, gaps }: Props) {
  const tone = !score ? '#a98bff' : score.total < 60 ? '#ff637f' : score.total < 85 || gaps ? '#ffbf64' : '#42f0c0';
  const label = score && (gaps && score.total >= 85 ? 'Incomplete' : score.verdict);
  const Icon = scanning ? ScanLine : Fingerprint;
  return (
    <div role={score ? 'region' : undefined} aria-label={score ? 'Trust score visualization' : undefined}
      className="score-dial relative grid aspect-square w-[90px] shrink-0 place-items-center min-[380px]:w-[102px] sm:w-[136px] xl:w-[160px]" style={{ color: tone }}>
      <svg aria-hidden="true" viewBox="0 0 168 168" className="absolute inset-0 size-full fill-none">
        <defs>
          <clipPath id="dial-sweep">
            <path d="M84 84L0 168V0H168V168Z" />
          </clipPath>
          <linearGradient id="bezel" x1="0" y1="0" x2="0.6" y2="1">
            <stop stopColor="white" stopOpacity=".25" /><stop offset=".5" stopColor="white" stopOpacity=".04" /><stop offset="1" stopColor="white" stopOpacity=".15" />
          </linearGradient>
          <radialGradient id="face">
            <stop stopColor="currentColor" stopOpacity=".19" /><stop offset="1" stopColor="#080b13" />
          </radialGradient>
        </defs>
        <circle cx="84" cy="84" r="80" fill="url(#face)" stroke="url(#bezel)" />
        <g transform="rotate(135 84 84)">
          <circle cx="84" cy="84" r="69" pathLength="400" stroke="#252839" strokeWidth="7" strokeLinecap="round" strokeDasharray="300 400" />
          {score && score.total > 0 && (
            <circle cx="84" cy="84" r="69" pathLength="400" stroke="currentColor" strokeWidth="7"
              strokeLinecap="round" strokeDasharray={`${score.total * 3} 400`} className="dial-light" />
          )}
        </g>
        <g clipPath="url(#dial-sweep)" stroke="currentColor">
          <circle cx="84" cy="84" r="58" pathLength="400" opacity=".58" strokeWidth="5" strokeDasharray="1 4" />
          <circle cx="84" cy="84" r="58" pathLength="400" opacity=".85" strokeWidth="10" strokeDasharray="1 24" />
          {!score && <circle cx="84" cy="84" r="69" pathLength="400" strokeWidth="2.5" strokeDasharray="2 3" opacity=".85" />}
        </g>
        <circle cx="84" cy="84" r="49" stroke="currentColor" strokeOpacity=".12" />
      </svg>
      {score ? (
        <div className="relative text-center" role="img" aria-label={`Trust score: ${score.total} out of 100, grade ${score.grade}, verdict: ${label}`}>
          <strong className="block text-[24px] font-bold leading-none tracking-[-.06em] tabular-nums sm:text-[40px]">{score.total}</strong>
          <span className="mt-1 block text-[9px] font-semibold uppercase tracking-[.12em] sm:text-[11px]">Grade {score.grade}</span>
        </div>
      ) : <Icon aria-hidden className={`relative size-[37%] ${scanning ? 'motion-safe:animate-pulse' : ''}`} strokeWidth={1.35} />}
      <span aria-hidden="true" className="absolute bottom-[7%] text-[9px] font-bold uppercase tracking-[.12em] sm:text-[10px]">{score ? '/ 100' : scanning ? 'Scan' : 'Ready'}</span>
    </div>
  );
}
