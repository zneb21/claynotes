import { ALL_FORMATS, AudioBufferSink, BlobSource, Input } from 'mediabunny'

const TARGET_RATE = 16_000
const SEGMENT_SECONDS = 30

async function resample(parts: Float32Array[], rate: number): Promise<Float32Array> {
  const length = parts.reduce((n, p) => n + p.length, 0)
  const context = new OfflineAudioContext(1, Math.ceil((length * TARGET_RATE) / rate), TARGET_RATE)
  const buffer = context.createBuffer(1, length, rate)
  const channel = buffer.getChannelData(0)
  let offset = 0
  for (const part of parts) {
    channel.set(part, offset)
    offset += part.length
  }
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
    let parts: Float32Array[] = []
    let samples = 0
    let rate = 0
    for await (const { buffer } of new AudioBufferSink(track).buffers(0, maxSeconds)) {
      rate = buffer.sampleRate
      const mono = new Float32Array(buffer.length)
      for (let c = 0; c < buffer.numberOfChannels; c++) {
        const data = buffer.getChannelData(c)
        for (let i = 0; i < mono.length; i++) mono[i]! += data[i]! / buffer.numberOfChannels
      }
      parts.push(mono)
      samples += mono.length
      if (samples >= rate * SEGMENT_SECONDS) {
        yield await resample(parts, rate)
        parts = []
        samples = 0
      }
    }
    if (samples) yield await resample(parts, rate)
  } finally {
    input.dispose()
  }
}
