import { env, pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers'
import ortMjs from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.mjs?url'
import ortWasm from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.wasm?url'

// Served from this site instead of the library's default CDN, so it works offline.
env.backends.onnx.wasm!.wasmPaths = {
  mjs: new URL(ortMjs, self.location.origin).href,
  wasm: new URL(ortWasm, self.location.origin).href,
}

let transcriber: AutomaticSpeechRecognitionPipeline | undefined

self.onmessage = async (event: MessageEvent<{ id: number; audio?: Float32Array }>) => {
  const { id, audio } = event.data
  try {
    if (!audio) {
      transcriber = (await pipeline('automatic-speech-recognition', 'onnx-community/whisper-base', {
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
    const output = await transcriber(audio)
    self.postMessage({ id, text: Array.isArray(output) ? output.map((o) => o.text).join(' ') : output.text })
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : String(error) })
  }
}
