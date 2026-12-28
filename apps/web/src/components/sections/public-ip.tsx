'use client';

import { Fragment, useRef, useState } from 'react';
import { Check, Copy, Eye, EyeOff, RefreshCw } from 'lucide-react';
import type { useConnection } from '@/lib/use-connection';

type Props = ReturnType<typeof useConnection> & {
  hidden: boolean;
  toggle: () => void;
  hasReport: boolean;
};

const messages = {
  idle: 'Waiting for browser',
  pending: 'Checking connection…',
  unavailable: 'IP unavailable',
  timeout: 'IP check timed out',
  offline: 'IP unavailable offline',
  reconnected: 'Refresh to check your IP'
};

const control = 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white disabled:opacity-50 sm:px-3 sm:text-sm';

export function PublicIp({ reading, refresh, hidden, toggle, hasReport }: Props) {
  const { value, state } = reading;
  const [feedback, setFeedback] = useState<'copied' | 'manual'>();
  const address = useRef<HTMLSpanElement>(null);
  const visible = value && !hidden;
  const locked = state === 'idle' || state === 'offline';
  const ipv6 = value?.family === 'IPv6';
  const size = ipv6
    ? 'text-[clamp(1.375rem,4vw,2.625rem)]'
    : 'text-[clamp(1.75rem,9vw,3.75rem)]';

  async function copy() {
    const node = address.current;
    if (!visible || !node) return;
    try {
      await navigator.clipboard.writeText(value.ip);
      if (address.current === node) setFeedback('copied');
    } catch {
      if (address.current !== node) return;
      window.getSelection()?.selectAllChildren(node);
      setFeedback('manual');
    }
  }

  return (
    <section aria-labelledby="ip-heading" className="relative isolate flex flex-col items-center py-2 text-center sm:py-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(16,185,129,0.09),transparent_70%)]" />
      <h1 id="ip-heading" className="text-base font-medium tracking-tight text-zinc-300 sm:text-xl">Your public IP address</h1>
      <div className="mt-2 flex w-full flex-wrap items-center justify-center gap-x-1 gap-y-2 sm:my-2 sm:gap-x-5">
        <div aria-live="polite" aria-atomic="true" className="flex min-h-11 w-full min-w-0 max-w-full items-center justify-center sm:min-h-[72px] sm:w-auto">
          {visible ? (
            <span ref={address} data-private="ip" dir="ltr"
              className={`select-all font-mono font-semibold leading-tight tracking-tight text-zinc-50 tabular-nums [overflow-wrap:anywhere] selection:bg-emerald-800 ${size}`}>
              {value.ip.split(':').map((part, i) => <Fragment key={i}>{i > 0 && <>:<wbr /></>}{part}</Fragment>)}
            </span>
          ) : (
            <span className="text-2xl font-semibold tracking-tight text-zinc-200 sm:text-4xl">
              {state === 'ready' ? 'IP hidden' : messages[state]}
            </span>
          )}
        </div>
        <button type="button" disabled={!visible} onClick={copy} aria-label="Copy IP"
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-emerald-400/50 bg-emerald-400/10 px-3 text-sm font-semibold text-emerald-300 hover:bg-emerald-400/20 disabled:opacity-50 sm:px-4">
          {feedback === 'copied' && visible ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />}
          Copy IP
        </button>
        <div className="flex items-center sm:order-last sm:basis-full sm:justify-center">
          <span className="order-last hidden sm:order-first sm:mr-3 sm:inline-flex sm:items-center sm:border-r sm:border-zinc-700 sm:pr-5">
            <Observation value={value} />
          </span>
          <button type="button" className={control} disabled={!hidden && !value && !hasReport}
            onClick={() => { setFeedback(undefined); toggle(); }}>
            {hidden ? <Eye size={16} aria-hidden /> : <EyeOff size={16} aria-hidden />}
            {hidden ? 'Show IP' : 'Hide IP'}
          </button>
          <button type="button" disabled={locked} className={control} onClick={() => { setFeedback(undefined); refresh(); }}>
            <RefreshCw size={15} aria-hidden className={state === 'pending' ? 'motion-safe:animate-spin' : ''} />
            Refresh IP
          </button>
        </div>
      </div>
      <div className="mt-1 sm:hidden"><Observation value={value} /></div>
      <p role="status" className="text-sm text-emerald-300">
        {visible && feedback === 'copied' && 'IP copied'}
        {visible && feedback === 'manual' && 'Clipboard unavailable. Select the address and choose Copy.'}
      </p>
    </section>
  );
}

function Observation({ value }: { value: Props['reading']['value'] }) {
  if (!value) return <span className="text-xs text-zinc-400">No current reading</span>;
  return (
    <span data-private="observation" className="inline-flex items-center gap-3 text-sm text-zinc-400">
      <span className="font-mono font-medium text-emerald-300">{value.family}</span>
      <time dateTime={new Date(value.seen).toISOString()}>Seen at {new Date(value.seen).toLocaleTimeString()}</time>
    </span>
  );
}
