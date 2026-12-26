import { expect, it } from 'vitest'
import { quietCut, SEGMENT_SECONDS } from './quietCut'

const rate = 100

it('cuts inside a pause', () => {
  const samples = new Float32Array(31 * rate).fill(0.5)
  samples.fill(0, 26 * rate, 26.6 * rate)
  const cut = quietCut(samples, rate)
  expect(cut).toBeGreaterThan(26 * rate)
  expect(cut).toBeLessThan(26.6 * rate)
})

it('never exceeds the limit and always moves forward', () => {
  for (const value of [0, 0.5]) {
    const cut = quietCut(new Float32Array(45 * rate).fill(value), rate)
    expect(cut).toBeGreaterThan(0)
    expect(cut).toBeLessThanOrEqual(SEGMENT_SECONDS * rate)
  }
})
