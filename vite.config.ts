import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      workbox: {
        // Audio clips are cached the first time they play, so lessons work offline afterwards.
        globIgnores: ['audio/**'],
        // Bundled fonts (Figtree, Noto Serif Tamil) are precached so the app looks right offline.
        globPatterns: ['**/*.{js,css,html,woff2,png,svg,webmanifest}'],
        runtimeCaching: [
          {
            // Whole-file fetches (preloading) are cached for offline use. Range requests from the
            // <audio> element go straight to the network: phones (iOS especially) are picky
            // about media served from a service worker.
            urlPattern: ({ url, request }) => url.pathname.startsWith('/audio/') && !request.headers.has('range'),
            handler: 'CacheFirst',
            options: { cacheName: 'pesu-audio', expiration: { maxEntries: 2000 } },
          },
        ],
      },
      manifest: {
        id: '/',
        name: 'Pesu — Learn Malaysian Tamil',
        short_name: 'Pesu',
        description: 'Daily lessons in spoken Malaysian Tamil',
        theme_color: '#0f5132',
        background_color: '#fbf7ef',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { environment: 'node' },
});
