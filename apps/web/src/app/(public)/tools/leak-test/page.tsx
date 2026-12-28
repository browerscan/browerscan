'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { gatherWebRTC } from '@/lib/fingerprint/webrtc';
import { publicAddress } from '@/lib/connection';
import { describeDns, runDnsTest } from '@/lib/dns-test';
import { assessWebRTC } from '@/lib/webrtc-verdict';
import type { DnsResolver, DnsTestResult } from '@browserscan/types';

type LeakStatus = 'pending' | 'testing' | 'safe' | 'leak' | 'same-network' | 'unknown' | 'detected' | 'not-detected';

interface LeakResult {
  webrtc: {
    status: LeakStatus;
    localIps: string[];
    publicIps: string[];
    /** Confirmed on another network. */
    flagged: string[];
    detail: string;
  };
  dns: {
    status: DnsTestResult['status'] | 'pending' | 'testing';
    label: string;
    resolvers: DnsResolver[];
    more: number;
    detail: string;
  };
  ipv6: {
    status: LeakStatus;
    address: string | null;
    detail: string;
  };
}

const relationLabels: Record<DnsResolver['relation'], string> = {
  'same-network': 'Same network as this connection',
  'public-service': 'Public DNS service',
  'other-network': 'Another network than this connection',
  unknown: 'Network not identified'
};

const webrtcLabels: Partial<Record<LeakStatus, string>> = {
  leak: 'Different network', safe: 'Match', 'same-network': 'Same network'
};

export default function LeakTestPage() {
  const [result, setResult] = useState<LeakResult>({
    webrtc: { status: 'pending', localIps: [], publicIps: [], flagged: [], detail: 'Not tested yet' },
    dns: { status: 'pending', label: 'Pending', resolvers: [], more: 0, detail: 'Not tested yet' },
    ipv6: { status: 'pending', address: null, detail: 'Not tested yet' }
  });
  const [publicIp, setPublicIp] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  const runTests = useCallback(async () => {
    setTesting(true);
    setResult({
      webrtc: { status: 'testing', localIps: [], publicIps: [], flagged: [], detail: 'Gathering WebRTC candidates' },
      dns: { status: 'testing', label: 'Testing', resolvers: [], more: 0, detail: 'Looking up names that exist only for this test' },
      ipv6: { status: 'testing', address: null, detail: 'Checking IPv6 reachability' }
    });

    // Independent of the address checks, so it starts at the same time.
    const dnsTest = runDnsTest();
    let observedPublicIp: string | null = null;

    // Get the public IP used as the comparison baseline.
    try {
      const res = await fetch('/api/tools/ip-lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      if (res.ok) {
        const json = await res.json() as { data: { ip: string } };
        observedPublicIp = json.data.ip;
      }
    } catch {
      observedPublicIp = null;
    }
    setPublicIp(observedPublicIp);

    // Test WebRTC
    try {
      const reading = await gatherWebRTC();
      const { ips } = reading;
      const publicIps = ips.filter(ip => publicAddress(ip));
      const localIps = ips.filter(ip => !publicAddress(ip));
      const { status, detail, flagged } = await assessWebRTC(observedPublicIp, reading);
      setResult(prev => ({ ...prev, webrtc: { status, localIps, publicIps, flagged, detail } }));
    } catch {
      setResult(prev => ({
        ...prev,
        webrtc: {
          status: 'unknown',
          localIps: [],
          publicIps: [],
          flagged: [],
          detail: 'WebRTC candidate collection was blocked or unavailable'
        }
      }));
    }

    const dns = await dnsTest;
    setResult(prev => ({ ...prev, dns: { status: dns?.status ?? 'unknown', ...describeDns(dns), resolvers: dns?.resolvers ?? [], more: dns?.more ?? 0 } }));

    // IPv6 reachability is not itself a leak. Report it separately.
    try {
      const res = await fetch('https://api6.ipify.org?format=json', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json() as { ip: string };
        const isV6 = json.ip.includes(':');
        setResult(prev => ({
          ...prev,
          ipv6: {
            status: isV6 ? 'detected' : 'unknown',
            address: isV6 ? json.ip : null,
            detail: isV6
              ? 'IPv6 is reachable. Connectivity alone does not prove a VPN bypass.'
              : 'The reachability service returned an unexpected non-IPv6 address.'
          }
        }));
      } else {
        throw new Error('IPv6 endpoint unavailable');
      }
    } catch {
      setResult(prev => ({
        ...prev,
        ipv6: {
          status: 'not-detected',
          address: null,
          detail: 'No IPv6 connection was observed. This does not prove VPN leak protection.'
        }
      }));
    } finally {
      setTesting(false);
    }
  }, []);

  useEffect(() => {
    runTests();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const statusColors = {
    pending: 'border-zinc-700 bg-zinc-800/50',
    testing: 'border-sky-500/30 bg-sky-500/10 animate-pulse',
    safe: 'border-emerald-500/30 bg-emerald-500/10',
    leak: 'border-rose-500/30 bg-rose-500/10',
    'same-network': 'border-sky-500/30 bg-sky-500/10',
    'public-service': 'border-sky-500/30 bg-sky-500/10',
    review: 'border-amber-500/30 bg-amber-500/10',
    'likely-leak': 'border-rose-500/30 bg-rose-500/10',
    unknown: 'border-amber-500/30 bg-amber-500/10',
    detected: 'border-sky-500/30 bg-sky-500/10',
    'not-detected': 'border-zinc-700 bg-zinc-800/40'
  };

  const statusIcons = {
    pending: '○',
    testing: '◎',
    safe: '✓',
    leak: '✗',
    'same-network': '●',
    'public-service': '●',
    review: '!',
    'likely-leak': '✗',
    unknown: '?',
    detected: '●',
    'not-detected': '○'
  };

  const statusText = {
    pending: 'text-zinc-500',
    testing: 'text-sky-400',
    safe: 'text-emerald-400',
    leak: 'text-rose-400',
    'same-network': 'text-sky-400',
    'public-service': 'text-sky-400',
    review: 'text-amber-400',
    'likely-leak': 'text-rose-400',
    unknown: 'text-amber-400',
    detected: 'text-sky-400',
    'not-detected': 'text-zinc-400'
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      {/* Header */}
      <div>
        <Link href="/tools" className="text-xs text-zinc-500 hover:text-zinc-400">← Back to Tools</Link>
        <p className="mt-4 text-xs uppercase tracking-[0.4em] text-zinc-500">BrowserScan Tools</p>
        <h1 className="text-3xl font-semibold text-zinc-50">WebRTC & DNS Leak Test</h1>
        <p className="mt-2 text-sm text-zinc-400">
          See which DNS servers answer for you, whether WebRTC shows another address, and whether IPv6 is reachable.
        </p>
        <p className="mt-2 text-sm text-zinc-300">
          The test starts when you open this page. It contacts Google and Cloudflare STUN servers and ipify, and sends
          your public addresses and your DNS servers’ addresses to our server and an IP lookup provider. No report is saved.
        </p>
      </div>

      {/* Your IP */}
      {publicIp && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
          <p className="text-xs text-zinc-500">Your Public IP</p>
          <p className="font-mono text-lg text-zinc-100">{publicIp}</p>
        </div>
      )}

      {/* Test Results */}
      <div className="space-y-4">
        {/* WebRTC */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className={`rounded-2xl border p-6 ${statusColors[result.webrtc.status]}`}
          role="region"
          aria-label="WebRTC leak result"
          data-state={result.webrtc.status}
        >
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className={`text-xl ${statusText[result.webrtc.status]}`}>
                  {statusIcons[result.webrtc.status]}
                </span>
                <h3 className="text-lg font-semibold text-zinc-100">WebRTC Leak Test</h3>
              </div>
              <p className="mt-1 text-sm text-zinc-400">
                WebRTC can expose your local and public IP addresses even when using a VPN.
              </p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-medium uppercase ${statusText[result.webrtc.status]}`}>
              {webrtcLabels[result.webrtc.status] ?? result.webrtc.status}
            </span>
          </div>

          {(result.webrtc.localIps.length > 0 || result.webrtc.publicIps.length > 0) && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {result.webrtc.localIps.length > 0 && (
                <div className="rounded-xl bg-black/30 p-3">
                  <p className="text-xs text-zinc-500">Local IPs Detected</p>
                  <div className="mt-1 space-y-1">
                    {result.webrtc.localIps.map(ip => (
                      <p key={ip} className="font-mono text-sm text-zinc-300">{ip}</p>
                    ))}
                  </div>
                </div>
              )}
              {result.webrtc.publicIps.length > 0 && (
                <div className="rounded-xl bg-black/30 p-3">
                  <p className="text-xs text-zinc-500">Public IPs via WebRTC</p>
                  <div className="mt-1 space-y-1">
                    {result.webrtc.publicIps.map(ip => (
                      <p key={ip} className={`font-mono text-sm [overflow-wrap:anywhere] ${result.webrtc.flagged.includes(ip) ? 'text-rose-400' : 'text-zinc-300'}`}>
                        {ip}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <p className="mt-3 text-xs text-zinc-400">{result.webrtc.detail}</p>
        </motion.div>

        {/* DNS */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1 }}
          className={`rounded-2xl border p-6 ${statusColors[result.dns.status]}`}
          role="region"
          aria-label="DNS leak result"
          data-state={result.dns.status}
        >
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className={`text-xl ${statusText[result.dns.status]}`}>
                  {statusIcons[result.dns.status]}
                </span>
                <h3 className="text-lg font-semibold text-zinc-100">DNS Leak Test</h3>
              </div>
              <p className="mt-1 text-sm text-zinc-400">
                DNS leaks can reveal your browsing activity to your ISP even when using a VPN.
              </p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-medium uppercase ${statusText[result.dns.status]}`}>
              {result.dns.label}
            </span>
          </div>
          {result.dns.resolvers.length > 0 && (
            <ul className="mt-4 divide-y divide-zinc-800 rounded-xl bg-black/30 px-3 text-sm">
              {result.dns.resolvers.map(({ ip, operator, country, relation }) => (
                <li key={ip} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5">
                  <span className="font-mono text-zinc-100 [overflow-wrap:anywhere]">{ip}</span>
                  <span className="text-zinc-300">{[operator, country].filter(Boolean).join(' · ') || 'Operator unknown'}</span>
                  <span className={`basis-full text-xs ${relation === 'other-network' ? 'text-amber-200' : 'text-zinc-400'}`}>{relationLabels[relation]}</span>
                </li>
              ))}
              {result.dns.more > 0 && <li className="py-2.5 text-zinc-400">{result.dns.more} more addresses were seen and not looked up.</li>}
            </ul>
          )}
          <p className="mt-3 text-xs text-zinc-400">{result.dns.detail}</p>
          <a
            href="https://one.one.one.one/help/"
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-block text-xs text-sky-400 hover:text-sky-300"
          >
            Check Cloudflare secure DNS configuration ↗
          </a>
        </motion.div>

        {/* IPv6 */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
          className={`rounded-2xl border p-6 ${statusColors[result.ipv6.status]}`}
          role="region"
          aria-label="IPv6 connectivity result"
          data-state={result.ipv6.status}
        >
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className={`text-xl ${statusText[result.ipv6.status]}`}>
                  {statusIcons[result.ipv6.status]}
                </span>
                <h3 className="text-lg font-semibold text-zinc-100">IPv6 Reachability</h3>
              </div>
              <p className="mt-1 text-sm text-zinc-400">
                IPv6 addresses can bypass VPN tunnels if not properly configured.
              </p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-medium uppercase ${statusText[result.ipv6.status]}`}>
              {result.ipv6.status === 'detected'
                ? 'IPv6 Detected'
                : result.ipv6.status === 'not-detected'
                  ? 'Not Observed'
                  : result.ipv6.status}
            </span>
          </div>
          {result.ipv6.address && (
            <p className="mt-3 font-mono text-sm text-sky-400">{result.ipv6.address}</p>
          )}
          <p className="mt-3 text-xs text-zinc-400">{result.ipv6.detail}</p>
        </motion.div>
      </div>

      {/* Retest Button */}
      <button
        onClick={runTests}
        disabled={testing}
        className="w-full rounded-xl border border-sky-500/40 bg-sky-500/10 py-3 text-sm font-medium text-sky-400 transition hover:bg-sky-500/20 disabled:opacity-50"
      >
        {testing ? 'Running Tests...' : 'Run Tests Again'}
      </button>

      {/* SEO Content Section */}
      <section className="mt-12 space-y-8 border-t border-zinc-800 pt-10">
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-zinc-100">
            What Is a WebRTC Leak and Why Should You Care?
          </h2>
          <p className="text-sm leading-relaxed text-zinc-400">
            Let me break this down for you. WebRTC stands for Web Real-Time Communication. It is the technology
            that lets you do video calls directly in your browser, no plugins needed. Google Meet, Zoom in your
            browser, Discord voice chat - all WebRTC. Over 3 billion devices use this technology every single day.
            Pretty amazing, right?
          </p>
          <p className="text-sm leading-relaxed text-zinc-400">
            But here is the problem. To make those peer-to-peer connections work, WebRTC needs to find out your
            IP address. Not just your VPN IP - your real IP. It is like having a security guard at your front door
            while someone is sneaking in through the back window. You paid for a VPN thinking you are protected,
            but WebRTC just told every website exactly who you are and where you are.
          </p>
          <p className="text-sm leading-relaxed text-zinc-400">
            This is not a theoretical problem. Right now, approximately 1.75 billion people worldwide use VPNs -
            that is about 23% of all internet users. And a huge chunk of them have no idea their browser might
            be leaking their real IP address through WebRTC while they think they are anonymous.
          </p>
        </div>

        {/* Statistics Table */}
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-zinc-100">
            The Numbers That Should Worry You
          </h2>
          <p className="text-sm leading-relaxed text-zinc-400">
            I am going to hit you with some real data here. This is not fear-mongering - these are actual
            statistics from security research:
          </p>
          <div className="overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-900/30">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800">
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase text-zinc-400">Metric</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase text-zinc-400">Statistic</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase text-zinc-400">Source</th>
                </tr>
              </thead>
              <tbody className="text-zinc-300">
                <tr className="border-b border-zinc-800/50">
                  <td className="px-4 py-3">Global VPN users</td>
                  <td className="px-4 py-3 font-mono text-emerald-400">1.75 billion</td>
                  <td className="px-4 py-3 text-xs text-zinc-500">Surfshark 2024</td>
                </tr>
                <tr className="border-b border-zinc-800/50">
                  <td className="px-4 py-3">VPN apps with DNS leaks</td>
                  <td className="px-4 py-3 font-mono text-rose-400">25%</td>
                  <td className="px-4 py-3 text-xs text-zinc-500">IMC Research</td>
                </tr>
                <tr className="border-b border-zinc-800/50">
                  <td className="px-4 py-3">VPN providers leaking traffic</td>
                  <td className="px-4 py-3 font-mono text-rose-400">40% (25/62)</td>
                  <td className="px-4 py-3 text-xs text-zinc-500">Security Study</td>
                </tr>
                <tr className="border-b border-zinc-800/50">
                  <td className="px-4 py-3">Free VPNs with no encryption</td>
                  <td className="px-4 py-3 font-mono text-rose-400">18%</td>
                  <td className="px-4 py-3 text-xs text-zinc-500">Mobile VPN Research</td>
                </tr>
                <tr>
                  <td className="px-4 py-3">Devices using WebRTC</td>
                  <td className="px-4 py-3 font-mono text-sky-400">3+ billion</td>
                  <td className="px-4 py-3 text-xs text-zinc-500">WebRTC Stats 2024</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-zinc-500">
            Let that sink in. One in four VPN apps on the Google Play Store has DNS leaks. 40% of tested
            VPN providers were leaking user traffic. These are not small, unknown services - this includes
            providers people pay money for every month.
          </p>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-zinc-100">
            DNS Leaks: Your ISP Knows Everything You Visit
          </h2>
          <p className="text-sm leading-relaxed text-zinc-400">
            Think of DNS like a phone book for the internet. When you type &quot;google.com&quot;, your computer
            asks a DNS server &quot;Hey, what is the IP address for google.com?&quot; Without a VPN, those questions
            go straight to your ISP. They can see every single website you visit. Every. Single. One.
          </p>
          <p className="text-sm leading-relaxed text-zinc-400">
            A good VPN is supposed to tunnel those DNS requests through their encrypted servers. But here is
            the sneaky part - sometimes your computer still sends DNS requests outside the tunnel, directly
            to your ISP. This is called a DNS leak. Your web traffic is encrypted and going through the VPN,
            but your DNS queries are basically shouting &quot;HEY ISP, I AM VISITING THIS WEBSITE!&quot;
          </p>
          <p className="text-sm leading-relaxed text-zinc-400">
            This happens more than you think. Windows has a feature called Smart Multi-Homed Name Resolution
            that sends DNS queries to all available network interfaces for speed. Great for performance,
            terrible for privacy. Your VPN might be working perfectly, and Windows is still ratting you out.
          </p>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-zinc-100">
            How Our WebRTC Leak Test Actually Works
          </h2>
          <p className="text-sm leading-relaxed text-zinc-400">
            Let me explain exactly what happens when you run this test. No black box magic here - I believe
            in transparency.
          </p>
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/30 p-4">
            <h3 className="mb-3 text-sm font-medium text-zinc-200">The Detection Process</h3>
            <div className="space-y-3 text-xs">
              <div className="flex items-start gap-3">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-500/20 text-sky-400">1</span>
                <div>
                  <span className="text-zinc-300">We create a WebRTC peer connection in your browser</span>
                  <span className="text-zinc-500"> - This is the same technology video calls use</span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-500/20 text-sky-400">2</span>
                <div>
                  <span className="text-zinc-300">We gather ICE candidates</span>
                  <span className="text-zinc-500"> - These contain your IP addresses for connection setup</span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-500/20 text-sky-400">3</span>
                <div>
                  <span className="text-zinc-300">We compare WebRTC IPs to your public IP</span>
                  <span className="text-zinc-500"> - An address on another network can be your real IP</span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-500/20 text-sky-400">4</span>
                <div>
                  <span className="text-zinc-300">If an address differs, we look up its network</span>
                  <span className="text-zinc-500"> - Our server and an IP lookup provider receive that address</span>
                </div>
              </div>
            </div>
          </div>
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/30 p-4">
            <h3 className="mb-3 text-sm font-medium text-zinc-200">What the Results Mean</h3>
            <div className="space-y-2 text-xs">
              <div className="flex items-start gap-2">
                <span className="mt-0.5 text-emerald-400">●</span>
                <div>
                  <span className="text-zinc-300">No Public IPs via WebRTC</span>
                  <span className="text-zinc-500"> - Your browser or an extension hides it. This does not test your VPN.</span>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <span className="mt-0.5 text-amber-400">●</span>
                <div>
                  <span className="text-zinc-300">Local IPs Only</span>
                  <span className="text-zinc-500"> - WebRTC shows private IPs (192.168.x.x) but no public one, so there is nothing to compare.</span>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <span className="mt-0.5 text-rose-400">●</span>
                <div>
                  <span className="text-zinc-300">Different network</span>
                  <span className="text-zinc-500"> - With a VPN this is often your own connection. It can also be another exit of the same VPN.</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-zinc-100">
            The IPv6 Problem Most People Ignore
          </h2>
          <p className="text-sm leading-relaxed text-zinc-400">
            IPv6 is the new version of internet addresses. We are running out of IPv4 addresses (the ones
            that look like 192.168.1.1), so the world is slowly moving to IPv6 (the ones that look like
            2001:0db8:85a3:0000:0000:8a2e:0370:7334). The problem? Most VPNs were built for IPv4.
          </p>
          <p className="text-sm leading-relaxed text-zinc-400">
            Here is what happens: Your IPv4 traffic goes through the VPN tunnel, nice and encrypted. But
            your IPv6 traffic? It might be going directly to the internet, completely bypassing your VPN.
            Some VPNs handle this by blocking IPv6 entirely. Others tunnel it properly. But many just ignore
            it - and that is where you get leaked.
          </p>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-zinc-100">
            How to Fix WebRTC, DNS, and IPv6 Leaks
          </h2>
          <p className="text-sm leading-relaxed text-zinc-400">
            These steps cover the common causes. Run the test again after each change.
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-zinc-800/60 bg-zinc-900/20 p-4">
              <h3 className="mb-2 text-sm font-medium text-emerald-400">Fix WebRTC Leaks</h3>
              <ul className="space-y-1 text-xs text-zinc-500">
                <li>• <strong className="text-zinc-400">VPN app:</strong> Turn on its WebRTC or IPv6 leak protection, then reconnect</li>
                <li>• <strong className="text-zinc-400">Firefox:</strong> Type about:config, search for media.peerconnection.enabled, set to false. Video calls stop working until you change it back</li>
                <li>• <strong className="text-zinc-400">Brave:</strong> Settings → Privacy and security → WebRTC IP handling policy → Disable non-proxied UDP</li>
                <li>• <strong className="text-zinc-400">Chrome and Edge:</strong> No built-in switch. Use your VPN&apos;s browser extension if it controls WebRTC</li>
              </ul>
            </div>
            <div className="rounded-lg border border-zinc-800/60 bg-zinc-900/20 p-4">
              <h3 className="mb-2 text-sm font-medium text-sky-400">Fix DNS Leaks</h3>
              <ul className="space-y-1 text-xs text-zinc-500">
                <li>• Use a VPN with built-in DNS leak protection (most good ones have this)</li>
                <li>• Use the DNS servers your VPN provides. A public resolver such as 1.1.1.1 can bypass them</li>
                <li>• Check whether secure DNS (DNS over HTTPS) in your browser overrides the VPN, then run this test again</li>
                <li>• Windows: Disable &quot;Smart Multi-Homed Name Resolution&quot;</li>
              </ul>
            </div>
            <div className="rounded-lg border border-zinc-800/60 bg-zinc-900/20 p-4">
              <h3 className="mb-2 text-sm font-medium text-amber-400">Fix IPv6 Leaks</h3>
              <ul className="space-y-1 text-xs text-zinc-500">
                <li>• Enable IPv6 leak protection in your VPN settings</li>
                <li>• If your VPN does not support IPv6, disable it on your system</li>
                <li>• Windows: netsh interface teredo set state disabled</li>
                <li>• Use a VPN that properly tunnels IPv6 traffic</li>
              </ul>
            </div>
            <div className="rounded-lg border border-zinc-800/60 bg-zinc-900/20 p-4">
              <h3 className="mb-2 text-sm font-medium text-violet-400">Best Practices</h3>
              <ul className="space-y-1 text-xs text-zinc-500">
                <li>• Always enable your VPN&apos;s kill switch feature</li>
                <li>• Test for leaks after every browser or VPN update</li>
                <li>• Use a reputable paid VPN (free VPNs have higher leak rates)</li>
                <li>• Consider using Tor for maximum anonymity</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-zinc-100">
            Which VPNs Are Most Likely to Leak?
          </h2>
          <p className="text-sm leading-relaxed text-zinc-400">
            I am not going to name specific brands because things change. But here is what the research shows:
            free VPN apps on mobile have the worst track record. 18% of them do not even encrypt your traffic
            at all - they are basically useless placebo apps. 25% have DNS leaks. Some even sell your data
            to third parties.
          </p>
          <p className="text-sm leading-relaxed text-zinc-400">
            The general rule: if you are not paying for the VPN, you are the product. A VPN service costs
            money to run - servers, bandwidth, staff. If they are giving it away for free, they are making
            money somewhere else. Usually by logging and selling your browsing data. The exact opposite of
            what you wanted.
          </p>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-zinc-100">
            Why Regular Leak Testing Matters
          </h2>
          <p className="text-sm leading-relaxed text-zinc-400">
            Your privacy setup is only as strong as its weakest link. You could have the most expensive VPN
            on the market, but if your browser is leaking your real IP through WebRTC, all that protection
            is worthless. It is like putting a state-of-the-art lock on your front door while leaving the
            back door wide open.
          </p>
          <p className="text-sm leading-relaxed text-zinc-400">
            Test after browser updates. Test after VPN updates. Test on new networks. Test periodically just
            to make sure nothing changed. This tool is free, runs in seconds, and could save you from exposing
            your real identity when you thought you were protected.
          </p>
          <p className="text-sm leading-relaxed text-zinc-400">
            WebRTC candidate collection runs in your browser. BrowserScan calls its own API for the public-IP
            comparison baseline and an IPv6-only reachability endpoint for the connectivity check. For DNS, your
            browser looks up six names that exist only for your test, and our DNS server sees which resolvers ask.
            It covers this browser only. A failed or blocked test is never shown as a safe result.
          </p>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-zinc-100">
            Frequently Asked Questions
          </h2>
          <div className="space-y-4">
            <div className="rounded-lg border border-zinc-800/60 bg-zinc-900/20 p-4">
              <h3 className="mb-2 text-sm font-medium text-zinc-200">Can websites detect that I am using a VPN?</h3>
              <p className="text-xs text-zinc-500">
                Yes. VPN IP addresses are often on known lists. That is why many streaming services block VPNs.
                But a VPN without leaks at least hides your real identity - they know you are using a VPN, but
                not who you actually are.
              </p>
            </div>
            <div className="rounded-lg border border-zinc-800/60 bg-zinc-900/20 p-4">
              <h3 className="mb-2 text-sm font-medium text-zinc-200">Why does my VPN provider say I am protected but this test shows a leak?</h3>
              <p className="text-xs text-zinc-500">
                VPN providers test their own servers and apps. They might not test every browser configuration
                or edge case. WebRTC leaks especially can slip through because they are browser-level, not
                VPN-level. Always verify with independent tests.
              </p>
            </div>
            <div className="rounded-lg border border-zinc-800/60 bg-zinc-900/20 p-4">
              <h3 className="mb-2 text-sm font-medium text-zinc-200">Is it illegal to use a VPN?</h3>
              <p className="text-xs text-zinc-500">
                In most countries, no. VPNs are legal tools used by businesses and individuals for legitimate
                privacy and security. However, some countries (China, Russia, UAE, etc.) have restrictions.
                Using a VPN to commit crimes is still illegal - the VPN does not make illegal activities legal.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
