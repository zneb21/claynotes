import { onGpu } from '../../ai/gpu'
import { openListener } from '../../ai/listener'
import { audioSegments } from './audio'
import type { Saved, SavedPart } from './read'
import type { RawPart, Reading } from './types'

/** About as much as fits on one screen, and a useful distance to jump in a lecture. */
const PART_SECONDS = 120

/** Whisper writes these over silence and music. */
const noise = /^[\s([*♪]*(music|silence|applause|blank_audio|inaudible|laughter|thank you\.?|thanks for watching[.!]?|you)?[\s)\]*♪.]*$/i

/** Joins short stretches into parts of about two minutes that start on a new sentence. */
export function joinSegments(segments: SavedPart[]): RawPart[] {
  const parts: RawPart[] = []
  for (const s of segments) {
    const text = noise.test(s.text) ? '' : s.text.trim()
    if (!text) continue
    const last = parts.at(-1)
    const long = last && s.seconds - (last.seconds ?? 0) >= PART_SECONDS
    if (last && (!long || (!/[.?!]$/.test(last.text) && s.seconds - (last.seconds ?? 0) < PART_SECONDS * 1.5))) last.text += ` ${text}`
    else parts.push({ title: '', text, seconds: Math.floor(s.seconds) })
  }
  return parts
}

export async function readRecording(blob: Blob, language: string, onProgress: (done: number) => void, saved: Saved): Promise<Reading> {
  // Each stretch is saved with its start. The last one is read again, because its end is not known.
  const done = saved.all().slice(0, -1)
  const from = saved.all().at(-1)?.seconds ?? 0
  await onGpu(async () => {
    const listener = await openListener()
    try {
      let n = done.length
      for await (const { samples, start, end, total } of audioSegments(blob, from)) {
        const part = { n: ++n, text: await listener.hear(samples, language), seconds: start }
        done.push(part)
        if (!saved.get(n)) await saved.set(part)
        onProgress(Math.min(0.99, end / total))
      }
    } finally {
      listener.close()
    }
  })
  return { unit: 'time', parts: joinSegments(done) }
}
