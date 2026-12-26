import { NEEDS_LISTENER } from './models'

type Reply = { id?: number; text?: string; error?: string; progress?: { file?: string; progress?: number } }
const CACHE = 'transformers-cache'
const ofWhisper = (url: string) => url.includes('whisper')

/** Set after a full download, because the browser can hold part of one. */
const COMPLETE = 'claynotes-listener'
export async function hasListener() {
  if (!localStorage.getItem(COMPLETE) || !(await caches.has(CACHE))) return false
  return (await (await caches.open(CACHE)).keys()).some((r) => ofWhisper(r.url) && r.url.includes('decoder'))
}

export async function removeListener() {
  localStorage.removeItem(COMPLETE)
  const cache = await caches.open(CACHE)
  for (const request of await cache.keys()) if (ofWhisper(request.url)) await cache.delete(request)
}

async function start(local: boolean, onProgress: (done: number) => void, signal?: AbortSignal) {
  const worker = new Worker(new URL('./whisper.worker.ts', import.meta.url), { type: 'module' })
  let nextId = 0
  const files = new Map<string, number>()
  const call = (message: { audio?: Float32Array; language?: string; local?: boolean }) =>
    new Promise<string>((resolve, reject) => {
      const id = nextId++
      signal?.addEventListener('abort', () => {
        worker.terminate()
        reject(new DOMException('Stopped', 'AbortError'))
      })
      worker.onerror = (e) => reject(new Error(e.message || 'The listening model stopped'))
      worker.onmessage = ({ data }: MessageEvent<Reply>) => {
        if (data.progress) {
          // Only the two large files matter for the progress shown.
          if (data.progress.file?.endsWith('.onnx')) files.set(data.progress.file, data.progress.progress ?? 0)
          onProgress([...files.values()].reduce((a, b) => a + b, 0) / 200)
        } else if (data.id === id) {
          if (data.error) reject(new Error(data.error))
          else resolve(data.text ?? '')
        }
      }
      worker.postMessage({ id, ...message }, message.audio ? [message.audio.buffer] : [])
    })
  try {
    await call({ local })
  } catch (e) {
    worker.terminate()
    throw e
  }
  return { hear: async (audio: Float32Array, language: string) => (await call({ audio, language })).trim(), close: () => worker.terminate() }
}

/** Downloads the model, then runs it once on silence, which also stores its runtime for offline use. */
export async function downloadListener(onProgress: (done: number) => void, signal: AbortSignal) {
  const listener = await start(false, onProgress, signal)
  await listener.hear(new Float32Array(16_000), 'en')
  listener.close()
  localStorage.setItem(COMPLETE, '1')
}

export async function openListener() {
  if (!(await hasListener())) throw new Error(NEEDS_LISTENER)
  return start(true, () => undefined)
}
