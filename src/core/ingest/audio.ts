import { ALL_FORMATS, AudioBufferSink, BlobSource, Input } from 'mediabunny'
import { quietCut, SEGMENT_SECONDS } from '../core/ingest/quietCut'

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

/** Streams mono 16 kHz segments, so a long video is never fully held in memory. */
export async function* audioSegments(file: Blob, maxSeconds: number): AsyncGenerator<Float32Array> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS })
  try {
    const track = await input.getPrimaryAudioTrack()
    if (!track) throw new Error('This file has no audio track')
    if (!(await track.canDecode())) throw new Error('This browser cannot decode the audio in this file')
    let pending = new Float32Array(0)
    let filled = 0
    let rate = 0
    for await (const { buffer } of new AudioBufferSink(track).buffers(0, maxSeconds)) {
      if (rate !== buffer.sampleRate) {
        if (filled) yield await resample(pending.slice(0, filled), rate)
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
        yield await resample(pending.slice(0, cut), rate)
        pending.copyWithin(0, cut, filled)
        filled -= cut
      }
    }
    if (filled) yield await resample(pending.slice(0, filled), rate)
  } finally {
    input.dispose()
  }
}
