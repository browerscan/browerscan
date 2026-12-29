import { Fingerprint, Radio, Shield } from 'lucide-react';

export const groups = [
  {
    name: 'Browser',
    shade: 'bg-[#f34e72] shadow-[0_0_12px_#f34e7226]',
    icon: Shield,
    tile: 'border-rose-300/20 bg-rose-400/[.09] text-rose-300',
    panel: 'border-[#382832] from-[#211820] to-[#0a0c12] from-0% to-40% shadow-[0_12px_32px_-25px_rgba(251,113,133,0.4)]',
    edge: 'via-rose-300/45'
  },
  {
    name: 'Fingerprint',
    shade: 'bg-[#f5a51a] shadow-[0_0_12px_#f5a51a26]',
    icon: Fingerprint,
    tile: 'border-amber-300/20 bg-amber-400/[.09] text-amber-300',
    panel: 'border-[#383024] from-[#211c16] to-[#0a0c12] from-0% to-40% shadow-[0_12px_32px_-25px_rgba(251,191,36,0.35)]',
    edge: 'via-amber-300/45'
  },
  {
    name: 'Network',
    shade: 'bg-[#0cc3de] shadow-[0_0_12px_#0cc3de26]',
    icon: Radio,
    tile: 'border-cyan-300/20 bg-cyan-400/[.09] text-cyan-300',
    panel: 'border-[#23363d] from-[#122128] to-[#0a0c12] from-0% to-40% shadow-[0_12px_32px_-25px_rgba(34,211,238,0.35)]',
    edge: 'via-cyan-300/45'
  }
] as const;

type Group = typeof groups[number];

// The three line drawings distinguish a shield, print ridges and a connected network.
// They are decorative, independent of measurements and never displayed as results.
function Signature({ name }: { name: Group['name'] }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 92 56" fill="none" stroke="currentColor" strokeWidth="1.1"
      className="ml-auto h-12 w-20 shrink-0 opacity-70 md:w-12 xl:w-20">
      {name === 'Browser' && Array.from({ length: 6 }, (_, index) => (
        <path key={index} d="M37 4L60 13V26Q60 42 37 52Q14 42 14 26V13Z"
          transform={`translate(${index * 5} 0)`} opacity={1 - index * .15} />
      ))}
      {name === 'Fingerprint' && Array.from({ length: 10 }, (_, index) => (
        <path key={index} d="M6 47C27 46 24 9 50 9C72 9 67 37 94 31"
          transform={`translate(${index * 2 - 9} ${index * 2.4 - 10})`} opacity={1 - Math.abs(index - 5) * .145} />
      ))}
      {name === 'Network' && (
        <>
          <path d="M6 37L25 17L49 31L61 7L85 22L70 46L49 31L30 49L6 37L49 31L85 22M25 17L30 49M25 17L61 7L70 46" opacity=".48" />
          {[[6,37],[25,17],[49,31],[61,7],[85,22],[70,46],[30,49]].map(([x,y]) => (
            <circle key={x} cx={x} cy={y} r={x === 49 ? 4 : 2.6} fill="#0b242b" />
          ))}
        </>
      )}
    </svg>
  );
}

export function GroupHeading({ group, label, caption }: { group: Group; label: string; caption: string }) {
  const { name, icon: Icon, tile, edge } = group;
  return (
    <div className="relative flex min-h-[68px] items-center gap-2.5 overflow-hidden border-b border-white/[.075] px-3.5 sm:min-h-[76px] xl:px-4">
      <span aria-hidden className={`absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent ${edge} to-transparent`} />
      <span className={`grid size-9 shrink-0 place-items-center rounded-xl border shadow-[inset_0_1px_0_#ffffff0b] ${tile}`}>
        <Icon size={19} strokeWidth={1.7} aria-hidden />
      </span>
      <div>
        <h2 className="text-[15px] font-semibold tracking-tight text-slate-100">{label}</h2>
        <p className="mt-0.5 text-xs text-slate-400">{caption}</p>
      </div>
      <div className={`ml-auto hidden min-[360px]:block md:hidden xl:block ${name === 'Browser' ? 'text-rose-400' : name === 'Fingerprint' ? 'text-amber-400' : 'text-cyan-400'}`}>
        <Signature name={name} />
      </div>
    </div>
  );
}

export const groupBox = 'min-w-0 overflow-hidden rounded-[18px] border bg-gradient-to-b';
export const groupRows = 'grid min-w-0 grid-cols-2 md:grid-cols-1';
export const groupAction = 'group flex min-h-11 min-w-0 items-center gap-2.5 border-white/[.06] px-3.5 py-2 text-left text-[13px] font-medium leading-4 text-slate-200 transition-colors hover:bg-white/[.055] hover:text-white focus-visible:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violet-300 odd:border-r [&:nth-child(n+3)]:border-t md:odd:border-r-0 md:[&:nth-child(2)]:border-t xl:px-4';
