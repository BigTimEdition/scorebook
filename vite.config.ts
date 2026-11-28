import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const PAPER = '#fbfaf4';

// `base: './'` keeps asset URLs relative, so the build works from any
// GitHub Pages sub-path (e.g. /scorebook/). Routing uses the URL hash,
// so no server-side rewrites are needed.
export default defineConfig({
  base: './',
  build: {
    rolldownOptions: {
      output: {
        // Libraries in their own files: they rarely change, so after an app
        // update the phone only re-downloads the (small) app code.
        codeSplitting: {
          groups: [
            { name: 'react', test: /[\\/]node_modules[\\/](react|react-dom|react-router|scheduler|cookie)[\\/]/ },
            { name: 'dexie', test: /[\\/]node_modules[\\/](dexie|dexie-react-hooks)[\\/]/ },
            { name: 'rough', test: /[\\/]node_modules[\\/]roughjs[\\/]/ },
          ],
        },
      },
    },
  },
  plugins: [
    react(),
    // Installable app + offline (SPEC.md §1, §6). The service worker precaches
    // the whole build, so after the first visit everything works with no
    // network. New versions wait until the player taps "Reload" (see
    // UpdateNotice), so an update never interrupts a game.
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        id: './',
        name: 'Scorebook',
        short_name: 'Scorebook',
        description: 'A score-tracking notebook for card, board and dice games.',
        lang: 'en',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: PAPER,
        theme_color: PAPER,
        categories: ['games', 'utilities'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // The app code, styles and fonts. (Fonts ship as woff2 and woff; every
        // browser we target uses woff2.) The icons, favicon and manifest are
        // added by includeAssets and the manifest above.
        globPatterns: ['**/*.{js,css,html,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
