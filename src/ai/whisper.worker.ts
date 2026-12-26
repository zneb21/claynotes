import { env, pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers'
import { WHISPER } from './models'
import ortMjs from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.mjs?url'
import ortWasm from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.wasm?url'

// Served from this site instead of the library's default CDN, so it works offline.
env.backends.onnx.wasm!.wasmPaths = {
  mjs: new URL(ortMjs, self.location.origin).href,
  wasm: new URL(ortWasm, self.location.origin).href,
}

const online = env.fetch
/** Files of this site are fine. Anything else counts as not found, and stored files never get this far. */
const storedOnly: typeof env.fetch = (input, init) => {
  const url = new URL(input, self.location.origin)
  return url.origin === self.location.origin || url.protocol === 'blob:' ? online(input, init) : Promise.resolve(new Response(null, { status: 404 }))
}

let transcriber: AutomaticSpeechRecognitionPipeline | undefined

self.onmessage = async (event: MessageEvent<{ id: number; audio?: Float32Array; language?: string; local?: boolean }>) => {
  const { id, audio, language, local } = event.data
  try {
    if (!audio) {
      // Downloads only when asked to. Otherwise a missing model is an error, never a surprise download.
      // The library finds stored files by their web address, so it has to believe the web is allowed.
      env.allowLocalModels = false
      env.fetch = local ? storedOnly : online
      transcriber = (await pipeline('automatic-speech-recognition', WHISPER, {
        device: 'webgpu',
        dtype: { encoder_model: 'fp32', decoder_model_merged: 'q4' },
        progress_callback: (p: { status: string; file?: string; progress?: number }) => {
          if (p.status === 'progress') self.postMessage({ progress: p })
        },
      })) as AutomaticSpeechRecognitionPipeline
      self.postMessage({ id, text: '' })
      return
    }
    if (!transcriber) throw new Error('Transcriber is not loaded')
    const output = await transcriber(audio, language ? { language, task: 'transcribe' } : {})
    self.postMessage({ id, text: Array.isArray(output) ? output.map((o) => o.text).join(' ') : output.text })
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : String(error) })
  }
}
