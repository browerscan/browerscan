'use client';

import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { z } from 'zod';
import Link from 'next/link';

interface ExposureAssessment {
  target_ip: string;
  capability: 'network_exposure_assessment';
  tcp_scan_performed: false;
  assessment: {
    asn: string;
    organization: string;
    country: string;
    is_hosting: boolean;
    is_proxy: boolean;
    is_vpn: boolean;
    is_tor: boolean;
    risk_score: number;
  };
  note: string;
}

const signalLabels: Array<{
  key: keyof Pick<
    ExposureAssessment['assessment'],
    'is_hosting' | 'is_proxy' | 'is_vpn' | 'is_tor'
  >;
  label: string;
}> = [
  { key: 'is_hosting', label: 'Hosting network' },
  { key: 'is_proxy', label: 'Proxy signal' },
  { key: 'is_vpn', label: 'VPN signal' },
  { key: 'is_tor', label: 'Tor signal' }
];

const commonPorts = [
  { port: 22, service: 'SSH', exposure: 'Restrict to trusted networks' },
  { port: 80, service: 'HTTP', exposure: 'Expected only for public web services' },
  { port: 443, service: 'HTTPS', exposure: 'Expected only for public TLS services' },
  { port: 3306, service: 'MySQL', exposure: 'Do not expose directly to the internet' },
  { port: 3389, service: 'RDP', exposure: 'Place behind VPN or zero-trust access' },
  { port: 5432, service: 'PostgreSQL', exposure: 'Do not expose directly to the internet' }
];

const ipAddress = z.string().ip();

const subscribe = () => () => {};

export default function NetworkExposurePage() {
  // Before hydration the form cannot validate an entry or intercept native submission.
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [targetIp, setTargetIp] = useState('');
  const [assessment, setAssessment] = useState<ExposureAssessment | null>(null);
  const [assessing, setAssessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const address = targetIp.trim();
  const invalid = address !== '' && !ipAddress.safeParse(address).success;

  async function assess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (assessing) return;
    if (invalid) {
      setAssessment(null);
      setError('Enter a valid IPv4 or IPv6 address, or clear the field to check your connection.');
      return;
    }
    setAssessing(true);
    setAssessment(null);
    setError(null);

    try {
      const response = await fetch('/api/tools/port-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(address ? { ip: address } : {})
      });
      const payload = await response.json() as { data?: ExposureAssessment };

      if (!response.ok || !payload.data) {
        setError(response.status === 429
          ? 'Too many requests. Wait a minute before trying again.'
          : 'Network assessment is unavailable. Check the address and try again later.');
        return;
      }

      setAssessment(payload.data);
    } catch {
      setError('The assessment could not finish. Check your connection and try again.');
    } finally {
      setAssessing(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <div>
        <Link href="/tools" className="text-xs text-zinc-500 hover:text-zinc-400">← Back to Tools</Link>
        <p className="mt-4 text-xs uppercase tracking-[0.4em] text-zinc-500">BrowserScan Tools</p>
        <h1 className="text-3xl font-semibold text-zinc-50">Network Exposure Assessment</h1>
        <p className="mt-2 max-w-2xl text-sm text-zinc-400">
          Inspect an IP address&apos;s public network identity and reputation signals using IP intelligence.
          No TCP port probe is performed.
        </p>
      </div>

      <section
        className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5"
        aria-labelledby="capability-heading"
      >
        <h2 id="capability-heading" className="text-sm font-semibold text-amber-300">
          Capability boundary
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          This check sends the address to an IP intelligence service. It cannot determine which ports are open or closed.
        </p>
      </section>

      <section className="rounded-2xl border border-zinc-800/80 bg-zinc-950/70 p-6" aria-labelledby="assessment-heading">
        <h2 id="assessment-heading" className="text-sm font-semibold text-zinc-100">Assess a public IP</h2>
        <form onSubmit={assess} className="mt-4 space-y-3">
          <label htmlFor="network-ip" className="block text-sm font-medium text-zinc-200">Public IP address</label>
          <p id="network-hint" className="text-sm text-zinc-400">
            Enter an IPv4 or IPv6 address. Leave it empty to use your current IP.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id="network-ip"
              disabled={!ready}
              value={targetIp}
              onChange={event => { setTargetIp(event.target.value); setError(null); }}
              aria-invalid={!!error && invalid}
              aria-describedby={error ? 'network-hint network-error' : 'network-hint'}
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 rounded-xl border border-zinc-600 bg-black/40 px-4 py-3 font-mono text-sm text-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            />
            <button
              type="submit"
              disabled={!ready || assessing}
              className="min-h-11 rounded-xl border border-amber-500/40 bg-amber-500/10 px-6 py-3 text-sm font-medium text-amber-300 hover:bg-amber-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:opacity-50"
            >
              {assessing ? 'Assessing…' : 'Assess network'}
            </button>
          </div>
          {error && <p id="network-error" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200" role="alert">{error}</p>}
        </form>
      </section>

      {assessment && (
        <section
          className="space-y-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-6"
          aria-labelledby="result-heading"
          aria-live="polite"
          data-testid="network-exposure-result"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-emerald-400">Observed network</p>
              <h2 id="result-heading" className="mt-1 font-mono text-xl text-zinc-100">{assessment.target_ip}</h2>
              <p className="mt-1 text-sm text-zinc-400">
                {assessment.assessment.organization} · {assessment.assessment.asn} · {assessment.assessment.country}
              </p>
            </div>
            <div className="rounded-lg border border-zinc-700 bg-black/30 px-4 py-3 text-right">
              <p className="text-xs text-zinc-500">IP risk score</p>
              <p className="font-mono text-2xl text-zinc-100">{assessment.assessment.risk_score}</p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="list" aria-label="Network signals">
            {signalLabels.map(({ key, label }) => {
              const detected = assessment.assessment[key];
              return (
                <div
                  key={key}
                  role="listitem"
                  className={`rounded-xl border px-4 py-3 ${
                    detected
                      ? 'border-amber-500/30 bg-amber-500/10'
                      : 'border-zinc-800 bg-black/20'
                  }`}
                >
                  <p className="text-xs text-zinc-500">{label}</p>
                  <p className={`mt-1 text-sm font-medium ${detected ? 'text-amber-300' : 'text-zinc-300'}`}>
                    {detected ? 'Detected' : 'Not detected'}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl border border-zinc-700 bg-black/25 p-4">
            <p className="text-sm font-medium text-zinc-200">TCP ports were not tested</p>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">{assessment.note}</p>
          </div>
        </section>
      )}

      <section className="space-y-4 border-t border-zinc-800 pt-10">
        <div>
          <h2 className="text-xl font-semibold text-zinc-100">Common port guidance</h2>
          <p className="mt-2 text-sm text-zinc-400">
            Reference only — these ports are not scanned by this page. Verify systems you own with an approved
            network scanner from a network location that can reach the target.
          </p>
        </div>
        <div className="overflow-x-auto rounded-xl border border-zinc-800">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-800 bg-zinc-900/60 text-xs uppercase text-zinc-500">
              <tr>
                <th className="px-4 py-3">Port</th>
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Guidance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {commonPorts.map((item) => (
                <tr key={item.port}>
                  <td className="px-4 py-3 font-mono text-zinc-200">{item.port}</td>
                  <td className="px-4 py-3 text-zinc-300">{item.service}</td>
                  <td className="px-4 py-3 text-zinc-500">{item.exposure}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
