import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,csv,wasm}'],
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
            src: 'Vrolijke Spaanse Kat met Waaier.ico',
            sizes: '192x192 512x512',
            type: 'image/x-icon',
            purpose: 'any maskable',
          },
        ],
      },
    }),
  ],
  test: {
    setupFiles: ['./src/setupTests.ts'],
  },
});
