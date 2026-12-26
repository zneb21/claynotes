/** Whisper reads 30 seconds at a time and ignores anything beyond that. */
export const SEGMENT_SECONDS = 30
const SEARCH_SECONDS = 8
const WINDOW_SECONDS = 0.2

/**
 * Finds where to end a segment: the middle of the quietest moment in the last seconds
 * before the limit, so words are not split between two segments.
 */
export function quietCut(samples: Float32Array, rate: number): number {
  const limit = Math.min(samples.length, rate * SEGMENT_SECONDS)
  const size = Math.max(1, Math.round(rate * WINDOW_SECONDS))
  let best = limit
  let bestEnergy = Infinity
  for (let start = Math.max(0, limit - rate * SEARCH_SECONDS); start + size <= limit; start += size) {
    let energy = 0
    for (let i = start; i < start + size; i++) energy += samples[i]! ** 2
    // "<=" prefers the latest of equally quiet moments, which keeps segments long.
    if (energy <= bestEnergy) {
      bestEnergy = energy
      best = start + Math.floor(size / 2)
    }
  }
  return Math.max(1, best)
}
