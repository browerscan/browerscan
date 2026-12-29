'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, FileCode2, LoaderCircle, RotateCw, ShieldCheck } from 'lucide-react';
import { headerNames, type HeaderKey, type HeaderReading } from '@/lib/request-headers';
import { requestTool, ToolRequestError } from '@/lib/tool-request';

const groups: { title: string; fields: HeaderKey[] }[] = [
  { title: 'Browser identity', fields: ['user-agent', 'sec-ch-ua', 'sec-ch-ua-mobile'] },
  { title: 'Content preferences', fields: ['accept', 'accept-language'] },
  { title: 'Request context', fields: ['sec-fetch-site', 'sec-fetch-mode', 'sec-fetch-dest'] },
  { title: 'Privacy preferences', fields: ['dnt', 'sec-gpc'] }
];

const explanations: Record<HeaderKey, string> = {
  'user-agent': 'Browser and system description. Browsers can simplify this string.',
  'sec-ch-ua': 'Browser brands and major versions, sometimes including a compatibility entry.',
  'sec-ch-ua-mobile': 'A mobile preference. ?1 means mobile and ?0 means otherwise.',
  accept: 'Content types this request accepts. A page navigation can ask for different types.',
  'accept-language': 'Preferred languages in priority order. Lower q values mean lower priority.',
  'sec-fetch-site': 'How the page that initiated the request relates to its destination.',
  'sec-fetch-mode': 'The fetch mode used by this request.',
  'sec-fetch-dest': 'The intended resource type. A script fetch normally reports the word empty.',
  dnt: 'The legacy Do Not Track preference. A value of 1 requests no tracking.',
  'sec-gpc': 'A value of 1 communicates a Global Privacy Control preference.'
};

type Reply = { status: 'ok'; data: HeaderReading } | { status: 'error'; message: string };
const focus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300';
const secondary = 'inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-sm text-slate-300 hover:bg-white/5 hover:text-white ' + focus;

function Reading({ field, result }: { field: HeaderKey; result: HeaderReading }) {
  const [feedback, setFeedback] = useState<'copied' | 'manual'>();
  const value = result.headers[field];
  const name = headerNames[field];

  async function copy() {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setFeedback('copied');
    } catch {
      setFeedback('manual');
    }
  }

  return (
    <div className="grid min-w-0 gap-2 px-4 py-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-6 sm:px-5 sm:py-4">
      <dt className="min-w-0">
        <span className="font-mono text-[13px] font-semibold text-slate-100">{name}</span>
        <span className="mt-1 block text-xs leading-5 text-slate-400">{explanations[field]}</span>
      </dt>
      <dd className="min-w-0 self-center">
        {value ? (
          <div className="flex min-w-0 items-start rounded-lg border border-white/[.07] bg-[#070a11]">
            <code dir="ltr" className="min-w-0 flex-1 select-all px-3 py-3 text-[13px] leading-5 text-cyan-100 [overflow-wrap:anywhere]">{value}</code>
            <button type="button" aria-label={`Copy ${name}`} title={`Copy ${name}`} onClick={copy}
              className={`inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:text-cyan-200 ${focus}`}>
              {feedback === 'copied' ? <Check size={16} className="text-emerald-300" aria-hidden /> : <Copy size={15} aria-hidden />}
            </button>
          </div>
        ) : (
          <span className="text-[13px] text-slate-400">{result.omitted.includes(field) ? 'Withheld by display limits' : 'Not received'}</span>
        )}
        <span role="status" className="mt-1 block text-xs text-slate-300 empty:hidden">
          {feedback === 'copied' ? `${name} copied` : feedback === 'manual' ? 'Select the value to copy it manually.' : ''}
        </span>
      </dd>
    </div>
  );
}

export default function RequestHeadersPage() {
  const [result, setResult] = useState<HeaderReading | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const active = useRef<AbortController | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function inspect() {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setResult(null);
    setError('');
    setBusy(true);
    try {
      const response = await requestTool<Reply>('/api/tools/request-headers', {
        method: 'GET', mode: 'same-origin', cache: 'no-store', credentials: 'omit',
        redirect: 'error', referrerPolicy: 'no-referrer'
      }, { signal: controller.signal, timeoutMs: 8000 });
      const reply = response.data;
      if (!response.ok || reply?.status !== 'ok' || !reply.data?.headers || !Array.isArray(reply.data.omitted)) {
        throw new Error();
      }
      if (!controller.signal.aborted) setResult(reply.data);
    } catch (reason) {
      if (!controller.signal.aborted) {
        setError(reason instanceof ToolRequestError ? reason.message : 'BrowserScan could not read the request. Try again.');
      }
    } finally {
      if (active.current === controller) {
        active.current = null;
        if (!controller.signal.aborted) setBusy(false);
      }
    }
  }

  function clear() {
    active.current?.abort();
    active.current = null;
    setBusy(false);
    setResult(null);
    setError('');
    trigger.current?.focus({ preventScroll: true });
  }

  const count = result ? Object.keys(result.headers).length : 0;
  const total = Object.keys(headerNames).length;
  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 px-3 pb-10 pt-3 sm:px-6 sm:pt-5">
      <Link href="/tools" className={`inline-flex min-h-11 items-center gap-2 rounded-md text-sm text-slate-300 hover:text-cyan-200 ${focus}`}>
        <ArrowLeft size={16} aria-hidden />Back to Tools
      </Link>
      <section aria-labelledby="headers-title" className="overflow-hidden rounded-2xl border border-[#222e3e] bg-[radial-gradient(ellipse_at_top_left,rgba(34,211,238,.09),transparent_65%),linear-gradient(155deg,#0d1520,#090d16)] shadow-[inset_0_1px_0_rgba(255,255,255,.05)]">
        <div className="space-y-4 px-4 py-5 sm:px-6 sm:py-6">
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-cyan-300/20 bg-cyan-400/[.08] text-cyan-300"><FileCode2 size={22} aria-hidden /></span>
            <h1 id="headers-title" className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">HTTP request headers</h1>
          </div>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
            See which browser, language and privacy headers reach BrowserScan on a single request. Your browser or a proxy can change what arrives.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button ref={trigger} type="button" onClick={inspect} disabled={busy}
              className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-cyan-300 px-4 text-sm font-semibold text-[#041820] hover:bg-cyan-200 disabled:opacity-60 ${focus}`}>
              {busy && <LoaderCircle className="motion-safe:animate-spin" size={16} aria-hidden />}
              {!busy && (result || error) && <RotateCw size={15} aria-hidden />}
              {busy ? 'Inspecting…' : result ? 'Inspect again' : error ? 'Try again' : 'Inspect request headers'}
            </button>
            {(busy || result) && <button type="button" className={secondary} onClick={clear}>{busy ? 'Cancel' : 'Clear results'}</button>}
            <p role="status" className="text-xs text-slate-300 sm:ml-auto">
              {busy ? 'Waiting for BrowserScan…' : result ? `${count} of ${total} fields displayed` : ''}
            </p>
          </div>
          {error && <p role="alert" className="text-sm text-rose-200">{error}</p>}
        </div>
        <p className="flex items-start gap-2 border-t border-white/[.07] bg-black/20 px-4 py-3 text-xs leading-5 text-slate-300 sm:px-6">
          <ShieldCheck aria-hidden size={16} className="mt-0.5 shrink-0 text-[#b698ff]" />
          This check sends no cookies or referrer. BrowserScan displays only selected headers, excludes IP and authorization headers, and saves no report.
        </p>
      </section>
      {result ? (
        <section aria-label="Request header results" className="space-y-4">
          <p className="text-sm leading-relaxed text-slate-400">
            An absent header only means it was missing from this request. Values longer than 512 characters or outside printable ASCII are withheld.
          </p>
          {groups.map(group => (
            <section key={group.title} className="overflow-hidden rounded-xl border border-[#222936] bg-[#0c111b]">
              <h2 className="border-b border-[#222936] bg-white/[.02] px-4 py-3 text-sm font-semibold text-slate-100 sm:px-5">{group.title}</h2>
              <dl className="divide-y divide-[#202735]">{group.fields.map(field => <Reading key={field} field={field} result={result} />)}</dl>
            </section>
          ))}
        </section>
      ) : (
        <section aria-labelledby="fields" className="rounded-xl border border-[#222936] bg-[#0c111b] p-4 sm:p-5">
          <h2 id="fields" className="text-sm font-semibold text-white">Fields covered by this check</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            {groups.map(group => (
              <div key={group.title} className="space-y-1">
                <dt className="text-sm text-slate-300">{group.title}</dt>
                <dd className="font-mono text-xs leading-5 text-slate-400">{group.fields.map(field => headerNames[field]).join(' · ')}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}
