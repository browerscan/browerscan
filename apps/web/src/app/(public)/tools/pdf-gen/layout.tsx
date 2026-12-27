import type { Metadata } from 'next';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  alternates: { canonical: '/tools/pdf-gen' },
  title: 'PDF Report Generator | BrowserScan',
  description: 'Print a completed live scan in the same tab. Learn how to save a PDF and what remains on the server.',
  openGraph: {
    siteName: 'BrowserScan',
    title: 'PDF Report Generator | BrowserScan',
    url: '/tools/pdf-gen',
    description: 'Save a live report using your browser. A demo cannot be exported.',
  },
};

export default function PdfGenLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
