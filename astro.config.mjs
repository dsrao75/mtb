// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// Static-first build: no server runtime, no database (V1.2 §09).
export default defineConfig({
  site: 'https://materialtoolbox.com',
  trailingSlash: 'always',
  output: 'static',
  markdown: { syntaxHighlight: false },
  integrations: [react(), sitemap()],
  vite: { plugins: [tailwindcss()] },
  security: {
    // Astro hashes its own inline scripts/styles into a CSP <meta> tag.
    // frame-ancestors and other header-only directives live in public/_headers.
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
    },
  },
});
