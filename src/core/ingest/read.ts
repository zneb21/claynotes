import type { Kind } from '../../data/db'
import type { OfficeJob } from './office.worker'
import { readText } from './sections'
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

export async function readFile(kind: Kind, blob: Blob, onProgress: (done: number) => void, saved: Saved = nothingSaved, language = 'en'): Promise<Reading> {
  if (kind === 'pdf') return (await import('./pdf')).readPdf(blob, onProgress, saved)
  if (kind === 'docx' || kind === 'pptx') return office(kind, blob)
  if (kind === 'text') return { unit: 'section', parts: readText(await blob.text()) }
  if (kind === 'image') return (await import('./ocr')).readImage(blob)
  return (await import('./recording')).readRecording(blob, language, onProgress, saved)
}
