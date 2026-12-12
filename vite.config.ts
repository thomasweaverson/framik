import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'],
      manifest: {
        name: 'framik — Visual Inspiration',
        short_name: 'framik',
        description: 'framik — a daily dose of visual inspiration.',
        theme_color: '#111111',
        background_color: '#111111',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
          { src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }
        ]
      },
      workbox: {
        navigateFallback: '/index.html',
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        runtimeCaching: [
          {
            // Openverse serves its resized previews from the API host. Cache
            // those directly; the JSON API itself stays network-only.
            urlPattern: /^https:\/\/api\.openverse\.org\/v1\/images\/[^/]+\/thumb\/$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'framik-artwork-previews',
              expiration: {
                maxEntries: 160,
                maxAgeSeconds: 60 * 60 * 24 * 30,
                purgeOnQuotaError: true
              },
              cacheableResponse: { statuses: [0, 200] }
            }
          },
          {
            urlPattern: /^https:\/\/((upload|thumb)\.wikimedia\.org|images\.metmuseum\.org|(live|farm\d+)\.staticflickr\.com)\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'framik-artwork-images',
              expiration: {
                maxEntries: 80,
                maxAgeSeconds: 60 * 60 * 24 * 30,
                purgeOnQuotaError: true
              },
              cacheableResponse: { statuses: [0, 200, 206] }
            }
          }
        ]
      }
    })
  ],
  server: { host: true }
});