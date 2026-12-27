import type { Draft, SourcePart } from './types'

/** Writes notes and questions in the background, so that a long file never freezes the screen. */
export async function writeInBackground(parts: SourcePart[]): Promise<Draft> {
  const worker = new Worker(new URL('./rules.worker.ts', import.meta.url), { type: 'module' })
  try {
    return await new Promise<Draft>((resolve, reject) => {
      worker.onmessage = ({ data }: MessageEvent<Draft>) => resolve(data)
      worker.onerror = (e) => reject(new Error(e.message || 'The writer stopped'))
      worker.postMessage(parts.map(({ n, title, text }) => ({ n, title, text })))
    })
  } finally {
    worker.terminate()
  }
}
