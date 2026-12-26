import { CreateWebWorkerMLCEngine, deleteModelAllInfoInCache, hasModelInCache } from '@mlc-ai/web-llm'
import type { Ask } from '../core/generate/model'

export const isDownloaded = (id: string) => hasModelInCache(id)
export const removeModel = (id: string) => deleteModelAllInfoInCache(id)

export type Session = { ask: Ask; close: () => void }

/** Loads a model in the background, downloading it first if it is not on this device. */
export async function openModel(id: string, onProgress: (done: number) => void, signal: AbortSignal): Promise<Session> {
  const worker = new Worker(new URL('./llm.worker.ts', import.meta.url), { type: 'module' })
  // A worker that dies or is stopped would otherwise leave the page waiting forever.
  const ended = new Promise<never>((_, reject) => {
    worker.onerror = (e) => reject(new Error(e.message || 'The AI stopped'))
    signal.addEventListener('abort', () => {
      worker.terminate()
      reject(new DOMException('Stopped', 'AbortError'))
    })
  })
  ended.catch(() => undefined)
  try {
    signal.throwIfAborted()
    const engine = await Promise.race([CreateWebWorkerMLCEngine(worker, id, { initProgressCallback: (p) => onProgress(p.progress) }), ended])
    return {
      close: () => worker.terminate(),
      ask: async (system, user, schema, maxTokens = 1400) => {
        const reply = await Promise.race([
          engine.chat.completions.create({
            messages: [
              { role: 'system', content: system },
              { role: 'user', content: user },
            ],
            temperature: 0.3,
            max_tokens: maxTokens,
            response_format: { type: 'json_object', schema: JSON.stringify(schema) },
            ...(id.startsWith('Qwen') ? { extra_body: { enable_thinking: false } } : {}),
          }),
          ended,
        ])
        return reply.choices[0]?.message.content ?? ''
      },
    }
  } catch (e) {
    worker.terminate()
    throw e
  }
}
