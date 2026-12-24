import { defineConfig } from 'vite';

/**
 * The site's public address, with a trailing slash. Link previews need full addresses,
 * so index.html uses it for og:url and og:image. Change it here when the site moves to its own domain.
 */
export const SITE_URL = 'https://junktr0n.github.io/questline/';

// Relative base so the build works at any path (GitHub Pages serves it under /questline/).
export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'site-url',
      // 'pre' so the address is in place before Vite reads the page's links.
      transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE_URL%', SITE_URL) },
    },
  ],
});
