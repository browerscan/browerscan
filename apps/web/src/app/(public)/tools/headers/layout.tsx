import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'HTTP Request Headers | BrowserScan',
  description: 'Inspect the browser, language and privacy headers BrowserScan receives for one request. Review the values and copy individual fields.',
  alternates: { canonical: '/tools/headers' }
};

export default function HeadersLayout({ children }: { children: ReactNode }) {
  return children;
}
