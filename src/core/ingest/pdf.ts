import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.mjs?url'
import { pagesToParts, type TextItem } from './pdfText'
import { ReadError, type Reading } from './types'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
const assets = `${import.meta.env.BASE_URL}pdf/`

export async function openPdf(blob: Blob) {
  try {
    return await pdfjs.getDocument({ data: await blob.arrayBuffer(), standardFontDataUrl: `${assets}standard_fonts/`, wasmUrl: `${assets}wasm/` }).promise
  } catch (e) {
    if (e instanceof Error && e.name === 'PasswordException') throw new ReadError('This PDF is password protected. Save an unprotected copy, then add it again.')
    throw new ReadError('This PDF is damaged and could not be opened.')
  }
}

export async function readPdf(blob: Blob, onProgress: (done: number) => void): Promise<Reading> {
  const pdf = await openPdf(blob)
  try {
    const pages: TextItem[][] = []
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n)
      const { items } = await page.getTextContent()
      pages.push(
        items.flatMap((i) => ('str' in i ? [{ str: i.str, size: Math.hypot(i.transform[2] as number, i.transform[3] as number), x: i.transform[4] as number, y: i.transform[5] as number, width: i.width, eol: i.hasEOL }] : [])),
      )
      page.cleanup()
      onProgress(n / pdf.numPages)
    }
    return { unit: 'page', parts: pagesToParts(pages) }
  } finally {
    await pdf.loadingTask.destroy()
  }
}

/** Draws one page to fit a width, sharp on high-density screens. */
export async function drawPage(pdf: Awaited<ReturnType<typeof openPdf>>, n: number, canvas: HTMLCanvasElement, width: number) {
  const page = await pdf.getPage(n)
  const scale = (width / page.getViewport({ scale: 1 }).width) * Math.min(devicePixelRatio || 1, 2)
  const viewport = page.getViewport({ scale })
  canvas.width = Math.round(viewport.width)
  canvas.height = Math.round(viewport.height)
  return page.render({ canvas, viewport })
}
