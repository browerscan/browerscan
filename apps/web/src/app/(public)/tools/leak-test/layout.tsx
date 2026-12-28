import type { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: { canonical: '/tools/leak-test' },
  title: 'WebRTC & DNS Leak Test - Free VPN Leak Detection Tool',
  description: 'See which DNS servers answer for your browser, whether WebRTC shows another IP address, and whether IPv6 is reachable.',
  keywords: ['webrtc leak test', 'dns leak test', 'vpn leak test', 'ip leak test', 'ipv6 leak test', 'webrtc ip leak', 'dns leak protection', 'vpn leak detection', 'browser privacy test'],
  openGraph: {
    title: 'WebRTC & DNS Leak Test | BrowserScan',
    description: 'See which DNS servers answer for your browser, whether WebRTC shows another IP address, and whether IPv6 is reachable.',
  },
};

export default function LeakTestLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
