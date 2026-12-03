import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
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
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/audio/'),
            handler: 'CacheFirst',
            options: { cacheName: 'pesu-audio', expiration: { maxEntries: 2000 }, rangeRequests: true },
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
