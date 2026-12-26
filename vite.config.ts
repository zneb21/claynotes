import { readdirSync, readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

/** Fonts and decoders for PDFs, and the text recognition for scans, served from this site so they work offline. */
const pdfAssets = ['standard_fonts', 'wasm'].flatMap((dir) =>
  readdirSync(`node_modules/pdfjs-dist/${dir}`)
    .filter((f) => !/LICENSE|\.(js|mjs)$/.test(f))
    .map((f) => ({ path: `pdf/${dir}/${f}`, file: `node_modules/pdfjs-dist/${dir}/${f}` })),
)
const assets = [
  ...pdfAssets,
  { path: 'ocr/worker.min.js', file: 'node_modules/tesseract.js/dist/worker.min.js' },
  { path: 'ocr/tesseract-core-simd-lstm.wasm.js', file: 'node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js' },
  ...['eng', 'fil'].map((l) => ({ path: `ocr/${l}.traineddata.gz`, file: `node_modules/@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz` })),
]

export default defineConfig({
  base: '/claynotes/',
  worker: { format: 'es' },
  build: { target: 'es2023', chunkSizeWarningLimit: 8000, rolldownOptions: { input: ['index.html', 'device-test.html'] } },
  plugins: [
    react(),
    {
      name: 'offline-assets',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const asset = assets.find((a) => req.url?.endsWith(a.path))
          if (asset) res.end(readFileSync(asset.file))
          else next()
        })
      },
      generateBundle() {
        for (const a of assets) this.emitFile({ type: 'asset', fileName: a.path, source: readFileSync(a.file) })
      },
    },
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
        // Without this, a first visit that loses its connection cannot open screens it has not shown yet.
        clientsClaim: true,
        // Fonts ship many alphabets. Only the Latin ones, which cover English and Filipino, are needed offline.
        globPatterns: ['**/*.{js,mjs,css,html,png,svg,webp}', '**/*-latin-*.woff2', 'pdf/**/*', 'ocr/**/*'],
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
