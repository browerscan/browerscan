import type { Metadata } from 'next';

export const metadata: Metadata = {
  openGraph: {
    siteName: 'BrowserScan',
    url: '/knowledge/privacy',
    title: 'Scan privacy and report access | BrowserScan',
    description: 'What a scan sends, who can read a report and how long it may remain available.',
  },
};

export default function PrivacyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
