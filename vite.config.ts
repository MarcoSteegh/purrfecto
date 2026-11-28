import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import { MAX_PRECACHE_BYTES } from './scripts/precacheLimit';

// Bij GitHub Pages draait de app onder /<repo>/; lokaal en in de release-zip
// blijft het de root. Deploy.yml zet VITE_BASE=/purrfecto/.
const base = process.env.VITE_BASE ?? '/';

export default defineConfig({
  base,
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,csv,wasm}'],
        // De gegenereerde zinnen-CSV is ruim 6 MiB (56.100 regels); zonder deze
        // limiet valt hij uit de precache en werken cloze-zinnen offline niet.
        maximumFileSizeToCacheInBytes: MAX_PRECACHE_BYTES,
      },
      manifest: {
        name: 'Purrfecto',
        short_name: 'Purrfecto',
        description: 'Spaanse werkwoordvervoeging oefenen met spaced repetition',
        theme_color: '#c45525',
        background_color: '#faf7f3',
        display: 'standalone',
        lang: 'nl',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'Vrolijke Spaanse Kat met Waaier.ico',
            sizes: '256x256',
            type: 'image/x-icon',
            purpose: 'any',
          },
        ],
      },
    }),
  ],
  test: {
    setupFiles: ['./src/setupTests.ts'],
    exclude: [
      ...configDefaults.exclude,
      'tests/e2e/**', // Playwright-suites horen bij `npx playwright test`, niet bij vitest
    ],
  },
});
