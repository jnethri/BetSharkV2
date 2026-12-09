import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

// ESPN's site API sends no CORS headers, so the app only ever fetches
// same-origin paths under /espn/*; Vite (dev/preview), nginx (Docker) and
// Vercel (vercel.json rewrites) forward them to ESPN. Keep these two
// targets in sync with nginx.conf and vercel.json.
export default defineConfig({
	plugins: [sveltekit()],
	server: {
		port: 5173,
		proxy: {
			'/espn/site': {
				target: 'https://site.api.espn.com',
				rewrite: (path) => path.replace(/^\/espn\/site/, ''),
				changeOrigin: true
			},
			'/espn/common': {
				target: 'https://site.web.api.espn.com',
				rewrite: (path) => path.replace(/^\/espn\/common/, ''),
				changeOrigin: true
			}
		}
	},
	build: {
		sourcemap: true
	}
});
