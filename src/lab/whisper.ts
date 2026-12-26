import { audioSegments } from '../core/ingest/audio'

export interface WhisperResult {
  loadSeconds: number
  audioSeconds: number
  transcribeSeconds: number
  transcript: string
}

interface Reply {
  id?: number
  text?: string
  error?: string
  progress?: { file?: string; progress?: number }
}

export async function runWhisper(
  file: File,
  maxSeconds: number,
  onProgress: (message: string, fraction: number) => void,
): Promise<WhisperResult> {
  const worker = new Worker(new URL('../ai/whisper.worker.ts', import.meta.url), { type: 'module' })
  let nextId = 0
  const call = (audio?: Float32Array) =>
    new Promise<string>((resolve, reject) => {
      const id = nextId++
      worker.onerror = (e) => reject(new Error(e.message || 'The transcription worker stopped'))
      worker.onmessage = ({ data }: MessageEvent<Reply>) => {
        if (data.progress) {
          onProgress(`Getting ${data.progress.file ?? 'model'}`, (data.progress.progress ?? 0) / 400)
        } else if (data.id === id) {
          if (data.error) reject(new Error(data.error))
          else resolve(data.text ?? '')
        }
      }
      worker.postMessage({ id, audio }, audio ? [audio.buffer] : [])
    })
  try {
    const loadStart = performance.now()
    await call()
    const loadSeconds = (performance.now() - loadStart) / 1000
    const start = performance.now()
    const texts: string[] = []
    let audioSeconds = 0
    for await (const segment of audioSegments(file, 0, maxSeconds)) {
      audioSeconds = segment.end
      texts.push((await call(segment.samples)).trim())
      onProgress(`Transcribed ${Math.round(audioSeconds)} seconds`, 0.25 + (audioSeconds / maxSeconds) * 0.75)
    }
    return {
      loadSeconds,
      audioSeconds,
      transcribeSeconds: (performance.now() - start) / 1000,
      transcript: texts.join(' '),
    }
  } finally {
    worker.terminate()
  }
}
