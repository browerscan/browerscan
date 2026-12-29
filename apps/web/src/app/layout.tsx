import type { Metadata } from 'next';
import './globals.css';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { QueryProvider } from '@/components/layout/query-provider';
import { ToastProvider } from '@/components/ui/toast';
import { SITE_URL } from '@/lib/env.server';
import { brand, homeTitle, overview } from '@/lib/scan-guide';

export const metadata: Metadata = {
  title: homeTitle,
  description: overview,
  metadataBase: new URL(SITE_URL),
  applicationName: brand,
  appleWebApp: { title: brand },
  authors: [{ name: brand, url: SITE_URL }],
  creator: brand,
  publisher: brand,
  openGraph: { siteName: brand, type: 'website' },
  category: 'technology'
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="en" suppressHydrationWarning>
			<head>
				<link rel="icon" href="/favicon.svg" type="image/svg+xml" sizes="any" />
				<link rel="icon" href="/favicon.ico" />
				<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
				<link rel="manifest" href="/site.webmanifest" />
				<meta name="theme-color" content="#10b981" media="(prefers-color-scheme: light)" />
				<meta name="theme-color" content="#09090b" media="(prefers-color-scheme: dark)" />
			</head>
			<body className="antialiased">
				<QueryProvider>
					<ToastProvider>
						<div className="flex min-h-screen flex-col bg-[#080d15] text-zinc-100 lg:pl-[252px]">
							<Header />
							<main id="main-content" tabIndex={-1} className="min-w-0 flex-1 scroll-mt-20 lg:scroll-mt-4 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-400">{children}</main>
							<Footer />
						</div>
					</ToastProvider>
				</QueryProvider>
			</body>
		</html>
	);
}
