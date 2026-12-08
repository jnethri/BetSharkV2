import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	// Consult https://svelte.dev/docs/kit/integrations
	// for more information about preprocessors
	preprocess: vitePreprocess({ sourceMap: true }),

	kit: {
		// Static SPA build served by nginx (see Dockerfile). All data loads
		// client-side, so the prerendered shell falls back to index.html.
		adapter: adapter({ fallback: 'index.html' })
	}
};

export default config;
