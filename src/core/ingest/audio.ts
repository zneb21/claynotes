import { ALL_FORMATS, AudioBufferSink, BlobSource, Input } from 'mediabunny'
import { ReadError } from './types'
import { quietCut, SEGMENT_SECONDS } from './quietCut'

const TARGET_RATE = 16_000

async function resample(samples: Float32Array, rate: number): Promise<Float32Array> {
  const length = Math.floor((samples.length * TARGET_RATE) / rate)
  const context = new OfflineAudioContext(1, Math.max(1, length), TARGET_RATE)
  const buffer = context.createBuffer(1, samples.length, rate)
  buffer.getChannelData(0).set(samples)
  const source = context.createBufferSource()
  source.buffer = buffer
  source.connect(context.destination)
  source.start()
  return (await context.startRendering()).getChannelData(0).slice()
}

export type Segment = { samples: Float32Array; start: number; end: number; total: number }

/** Streams mono 16 kHz segments, so a long video is never fully held in memory. */
export async function* audioSegments(file: Blob, from = 0, to = Infinity): AsyncGenerator<Segment> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS })
  try {
    const track = await input.getPrimaryAudioTrack()
    if (!track) throw new ReadError('This recording has no sound to read.')
    if (!(await track.canDecode())) throw new ReadError('This browser cannot play the sound in this file. Save it as MP4 or MP3, then add it again.')
    let pending = new Float32Array(0)
    let filled = 0
    let rate = 0
    let at = -1
    const total = Math.min(to, await input.computeDuration())
    const segment = async (length: number): Promise<Segment> => {
      const start = at
      at += length / rate
      return { samples: await resample(pending.slice(0, length), rate), start, end: at, total }
    }
    for await (const { buffer, timestamp } of new AudioBufferSink(track).buffers(from, to)) {
      if (at < 0) at = Math.max(0, timestamp)
      if (rate !== buffer.sampleRate) {
        if (filled) yield await segment(filled)
        rate = buffer.sampleRate
        pending = new Float32Array(rate * (SEGMENT_SECONDS + 1))
        filled = 0
      }
      if (filled + buffer.length > pending.length) {
        const larger = new Float32Array(filled + buffer.length)
        larger.set(pending.subarray(0, filled))
        pending = larger
      }
      for (let c = 0; c < buffer.numberOfChannels; c++) {
        const data = buffer.getChannelData(c)
        for (let i = 0; i < data.length; i++) {
          pending[filled + i] = (c ? pending[filled + i]! : 0) + data[i]! / buffer.numberOfChannels
        }
      }
      filled += buffer.length
      while (filled >= rate * SEGMENT_SECONDS) {
        const cut = quietCut(pending.subarray(0, filled), rate)
        yield await segment(cut)
        pending.copyWithin(0, cut, filled)
        filled -= cut
      }
    }
    if (filled) yield await segment(filled)
  } finally {
    input.dispose()
  }
}
