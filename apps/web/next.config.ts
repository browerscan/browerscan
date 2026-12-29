import type { NextConfig } from "next";

// These pages are prerendered at build time. Bound HTTP freshness without enabling ISR.
const guidancePaths = ['/tools/pdf-gen', '/knowledge/privacy', '/llms.txt', '/index.md'];

const nextConfig: NextConfig = {
	// Security headers
	async headers() {
		return [
			...guidancePaths.map(source => ({
				source,
				headers: [{ key: 'Cache-Control', value: 'public, max-age=300, must-revalidate' }]
			})),
			{
				source: '/(.*)',
				headers: [
					{
						key: 'X-Content-Type-Options',
						value: 'nosniff'
					},
					{
						key: 'X-Frame-Options',
						value: 'DENY'
					},
					{
						key: 'X-XSS-Protection',
						value: '1; mode=block'
					},
					{
						key: 'Referrer-Policy',
						value: 'strict-origin-when-cross-origin'
					},
					{
						key: 'Permissions-Policy',
						value: 'camera=(), microphone=(), geolocation=()'
					}
				]
			},
			{
				source: '/tools/pdf-gen',
				headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }]
			},
			...['/report/:path*', '/api/scan/:path*'].map(source => ({
				source,
				headers: [
					{ key: 'Cache-Control', value: 'private, no-store' },
					{ key: 'Referrer-Policy', value: 'no-referrer' },
					{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }
				]
			}))
		];
	}
};

export default nextConfig;

// Enable calling `getCloudflareContext()` in `next dev`.
// See https://opennext.js.org/cloudflare/bindings#local-access-to-bindings.
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
if (process.env.NODE_ENV === 'development') {
  initOpenNextCloudflareForDev();
}
