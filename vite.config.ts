import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/claynotes/',
  worker: { format: 'es' },
  build: { target: 'es2023', chunkSizeWarningLimit: 8000, rolldownOptions: { input: ['index.html', 'device-test.html'] } },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Claynotes',
        short_name: 'Claynotes',
        description: 'Offline study notes, quizzes and flashcards',
        display: 'standalone',
        background_color: '#F5F3EB',
        theme_color: '#F5F3EB',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        // Fonts ship many alphabets. Only the Latin ones, which cover English and Filipino, are needed offline.
        globPatterns: ['**/*.{js,mjs,css,html,png,svg,webp}', '**/*-latin-*.woff2'],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        // The transcription runtime is large, so it is stored on first use.
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.endsWith('.wasm'),
            handler: 'CacheFirst',
            options: { cacheName: 'claynotes-wasm' },
          },
        ],
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
})
