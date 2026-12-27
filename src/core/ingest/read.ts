import type { Kind } from '../../data/db'
import type { OfficeJob } from './office.worker'
import { pageFrom, readText } from './sections'
import { ReadError, type Reading } from './types'

export async function office<T>(task: OfficeJob['task'], blob: Blob, n?: number): Promise<T> {
  const worker = new Worker(new URL('./office.worker.ts', import.meta.url), { type: 'module' })
  try {
    const data = await blob.arrayBuffer()
    return await new Promise<T>((resolve, reject) => {
      worker.onmessage = ({ data: reply }: MessageEvent<{ result?: T; error?: string; friendly?: boolean }>) =>
        reply.error === undefined ? resolve(reply.result as T) : reject(reply.friendly ? new ReadError(reply.error) : new Error(reply.error))
      worker.onerror = (e) => reject(new Error(e.message || 'The reader stopped'))
      worker.postMessage({ task, data, n } satisfies OfficeJob, [data])
    })
  } finally {
    worker.terminate()
  }
}

/** Work kept from an earlier try, so a long file carries on instead of starting over. */
export type SavedPart = { n: number; text: string; seconds: number }
export type Saved = { get(n: number): SavedPart | undefined; all(): SavedPart[]; set(part: SavedPart): Promise<unknown> }
const nothingSaved: Saved = { get: () => undefined, all: () => [], set: async () => undefined }

const letters = (text: string) => text.match(/\p{L}/gu)?.length ?? 0

/** Some slides are only a picture of a page. What can be seen on those is read as well. */
async function readPictured(reading: Reading, blob: Blob, onProgress: (done: number) => void, saved: Saved): Promise<Reading> {
  const bare = reading.parts.flatMap((p, i) => (letters(p.text) < 20 ? [i] : []))
  let reader: Awaited<ReturnType<typeof import('./ocr').openReader>> | undefined
  try {
    for (const [done, i] of bare.entries()) {
      let text = saved.get(i + 1)?.text
      if (text === undefined) {
        const pictures = await office<Blob[]>('pictures', blob, i + 1)
        text = ''
        if (pictures.length) {
          const { openReader, readPicture, SMALLEST } = await import('./ocr')
          reader ??= await openReader()
          for (const picture of pictures) text += `${text && '\n\n'}${await readPicture(reader, picture, SMALLEST).catch(() => '')}`
          await saved.set({ n: i + 1, text, seconds: 0 })
        }
      }
      const seen = pageFrom(text)
      const part = reading.parts[i]!
      if (letters(seen.text) > 20) reading.parts[i] = { title: part.title || seen.title, text: [part.text, seen.text].filter(Boolean).join('\n') }
      onProgress((done + 1) / bare.length)
    }
  } finally {
    await reader?.close()
  }
  return reading
}

export async function readFile(kind: Kind, blob: Blob, onProgress: (done: number) => void, saved: Saved = nothingSaved, language = 'en'): Promise<Reading> {
  if (kind === 'pdf') return (await import('./pdf')).readPdf(blob, onProgress, saved)
  if (kind === 'docx') return office(kind, blob)
  if (kind === 'pptx') return readPictured(await office<Reading>(kind, blob), blob, onProgress, saved)
  if (kind === 'text') return { unit: 'section', parts: readText(await blob.text()) }
  if (kind === 'image') return (await import('./ocr')).readImage(blob)
  return (await import('./recording')).readRecording(blob, language, onProgress, saved)
}
