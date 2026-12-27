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
				<a
					href="#main-content"
					className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-emerald-500 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 focus:ring-offset-zinc-900"
				>
					Skip to main content
				</a>
				<QueryProvider>
					<ToastProvider>
						<div className="flex min-h-screen flex-col bg-[#09090b] text-zinc-100">
							<Header />
							<main id="main-content" className="flex-1">{children}</main>
							<Footer />
						</div>
					</ToastProvider>
				</QueryProvider>
			</body>
		</html>
	);
}
