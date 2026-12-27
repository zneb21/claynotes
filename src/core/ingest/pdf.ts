import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.mjs?url'
import { toItems } from './items'
import { pageFrom } from './sections'
import { pagesToParts, type TextItem } from './pdfText'
import type { Saved } from './read'
import { ReadError, type Reading } from './types'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
const assets = `${import.meta.env.BASE_URL}pdf/`

export async function openPdf(blob: Blob) {
  try {
    return await pdfjs.getDocument({ data: await blob.arrayBuffer(), standardFontDataUrl: `${assets}standard_fonts/`, wasmUrl: `${assets}wasm/` }).promise
  } catch (e) {
    if (e instanceof Error && e.name === 'PasswordException') throw new ReadError('This PDF is password protected. Save an unprotected copy, then add it again.')
    if (e instanceof Error && e.name === 'InvalidPDFException') throw new ReadError('This PDF is damaged and could not be opened.')
    // Anything else, such as the reader itself not loading, says nothing about the file.
    throw e
  }
}

type Pdf = Awaited<ReturnType<typeof openPdf>>

/** The words of every page, and the height of the first one when it is shaped like a slide. */
async function allItems(pdf: Pdf, onPage: (n: number) => void = () => undefined) {
  const pages: TextItem[][] = []
  // A few pages are asked for at once, so the reader never waits for the next question.
  for (let n = 1; n <= pdf.numPages; n += 8) {
    pages.push(...(await Promise.all(Array.from({ length: Math.min(8, pdf.numPages - n + 1) }, (_, i) => pageItems(pdf, n + i)))))
    onPage(pages.length)
  }
  const { width, height } = (await pdf.getPage(1)).getViewport({ scale: 1 })
  return { pages, slides: width > height * 1.15 ? height : 0 }
}

async function pageItems(pdf: Pdf, n: number): Promise<TextItem[]> {
  const page = await pdf.getPage(n)
  const { items } = await page.getTextContent()
  const view = page.getViewport({ scale: 1 })
  page.cleanup()
  return toItems(items, view)
}

/** Only the text of a PDF, with its bullets kept. A scanned page comes back empty. */
export async function readOutline(blob: Blob) {
  const pdf = await openPdf(blob)
  try {
    const { pages, slides } = await allItems(pdf)
    return pagesToParts(pages, true, slides)
  } finally {
    await pdf.loadingTask.destroy()
  }
}

export async function readPdf(blob: Blob, onProgress: (done: number) => void, saved: Saved): Promise<Reading> {
  const pdf = await openPdf(blob)
  try {
    const { pages, slides } = await allItems(pdf, (n) => onProgress((n / pdf.numPages) * 0.1))
    const parts = pagesToParts(pages, false, slides)
    // Pages with almost no text are scans or pictures, so what can be seen on them is read instead.
    const letters = (text: string) => text.match(/\p{L}/gu)?.length ?? 0
    const scans = pages.flatMap((items, i) => (letters(items.map((t) => t.str).join('')) > 20 ? [] : [i]))
    if (scans.length) {
      const { openReader } = await import('./ocr')
      const reader = await openReader()
      try {
        for (const [done, i] of scans.entries()) {
          let text = saved.get(i + 1)?.text
          if (text === undefined) {
            const canvas = document.createElement('canvas')
            await (await drawPage(pdf, i + 1, canvas, 1700 / Math.min(devicePixelRatio || 1, 2))).promise
            text = await reader.read(canvas)
            // Safari keeps the memory of a canvas until its size is cleared.
            canvas.width = canvas.height = 0
            await saved.set({ n: i + 1, text, seconds: 0 })
          }
          const seen = pageFrom(text)
          if (letters(seen.title + seen.text) > letters(parts[i]!.title + parts[i]!.text)) parts[i] = seen
          onProgress(0.1 + ((done + 1) / scans.length) * 0.9)
        }
      } finally {
        await reader.close()
      }
    }
    return { unit: 'page', parts }
  } finally {
    await pdf.loadingTask.destroy()
  }
}

/** Draws one page to fit a width, sharp on high-density screens. */
export async function drawPage(pdf: Pdf, n: number, canvas: HTMLCanvasElement, width: number) {
  const page = await pdf.getPage(n)
  const scale = (width / page.getViewport({ scale: 1 }).width) * Math.min(devicePixelRatio || 1, 2)
  const viewport = page.getViewport({ scale })
  canvas.width = Math.round(viewport.width)
  canvas.height = Math.round(viewport.height)
  return page.render({ canvas, viewport })
}
