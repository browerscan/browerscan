import { Terminal } from 'lucide-react';

const messages = {
  idle: 'Not checked',
  scanning: 'Checking this browser. Keep this page open.',
  complete: 'Result in this tab',
  error: 'Scan interrupted. No report was saved.',
  offline: 'Offline · Scan unavailable'
};

export type ScanConsoleState = keyof typeof messages;

export function ScanConsole({ state }: { state: ScanConsoleState }) {
  const tone = state === 'error' || state === 'offline' ? 'text-amber-300' : 'text-emerald-300';
  return (
    <div role="region" aria-label="Scan console" aria-live="polite"
      className="flex min-h-9 items-center gap-2 rounded-lg border border-emerald-500/20 bg-black/50 px-3 py-2 font-mono text-xs sm:text-sm">
      <Terminal size={16} className={tone} aria-hidden />
      <span className="shrink-0 whitespace-nowrap text-zinc-400">Full scan</span>
      <span className={`ml-auto text-right ${tone}`}>{messages[state]}</span>
    </div>
  );
}
