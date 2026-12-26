import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'
import { decompress } from 'wawoff2'
import type { ManifestTransform } from 'workbox-build'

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

/** Fonts for printed reviewers. A PDF cannot hold web fonts, so they are unpacked into plain ones here. */
const printFonts = Object.entries({
  'nunito-600': 'nunito/files/nunito-latin-600-normal',
  'nunito-800': 'nunito/files/nunito-latin-800-normal',
  'nunito-more': 'nunito/files/nunito-latin-ext-600-normal',
  'grandstander-700': 'grandstander/files/grandstander-latin-700-normal',
  'barlow-400': 'barlow/files/barlow-latin-400-normal',
  'barlow-700': 'barlow/files/barlow-latin-700-normal',
  'lobster-400': 'lobster/files/lobster-latin-400-normal',
}).map(([name, file]) => ({ path: `print/${name}.ttf`, file: `node_modules/@fontsource/${file}.woff2` }))
// One at a time, because the unpacker reuses its memory.
let unpacking: Promise<unknown> = Promise.resolve()
const unpack = (file: string) => {
  const next = unpacking.then(async () => Buffer.from(await decompress(readFileSync(file))))
  unpacking = next.catch(() => {})
  return next
}

/**
 * Workbox saves the app one file at a time, which took a minute on a first visit. This script runs beside it and
 * fills the same cache eight files at a time, so Workbox finds them there. Anything it misses, Workbox still gets.
 */
const warmUp: ManifestTransform = (manifest) => {
  const files = manifest.map(({ url, revision }) => [url, revision])
  writeFileSync(
    'dist/warm.js',
    `const files = ${JSON.stringify(files)}
async function warm() {
  const cache = await caches.open('workbox-precache-v2-' + registration.scope)
  const next = async () => {
    for (let file = files.shift(); file; file = files.shift()) {
      const [path, revision] = file
      const url = new URL(path, registration.scope)
      const key = new URL(url)
      if (revision) key.searchParams.set('__WB_REVISION__', revision)
      try {
        if (await cache.match(key)) continue
        const response = await fetch(url, { cache: revision ? 'reload' : 'default', credentials: 'same-origin' })
        if (response.ok && !response.redirected) await cache.put(key, response)
      } catch {}
    }
  }
  await Promise.all(Array.from({ length: 8 }, next))
}
addEventListener('install', (event) => event.waitUntil(warm()))
`,
  )
  return { manifest, warnings: [] }
}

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
          const font = printFonts.find((f) => req.url?.endsWith(f.path))
          if (font) void unpack(font.file).then((data) => res.end(data), next)
          else if (asset) res.end(readFileSync(asset.file))
          else next()
        })
      },
      async generateBundle() {
        for (const f of printFonts) this.emitFile({ type: 'asset', fileName: f.path, source: await unpack(f.file) })
        for (const a of assets) this.emitFile({ type: 'asset', fileName: a.path, source: readFileSync(a.file) })
      },
    },
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'Claynotes',
        short_name: 'Claynotes',
        description: 'Offline study notes, quizzes and flashcards',
        display: 'standalone',
        background_color: '#DCEBEA',
        theme_color: '#DCEBEA',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        // Without this, a first visit that loses its connection cannot open screens it has not shown yet.
        clientsClaim: true,
        // Fonts ship many alphabets. Only the Latin ones, which cover English and Filipino, are needed offline.
        globPatterns: ['**/*.{js,mjs,css,html,png,svg,webp}', '**/*-latin-*.woff2', 'pdf/**/*', 'ocr/**/*', 'print/**/*'],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        importScripts: ['warm.js'],
        manifestTransforms: [warmUp],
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
