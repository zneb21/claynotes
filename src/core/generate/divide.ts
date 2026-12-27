import { contentWords, sentences, stem } from '../text'
import type { SourcePart } from './types'

/** How a teacher says that something new begins. What follows is often the name of it. */
const turns = [
  /^(?:(?:okay|ok|so|now|alright|all right|next|then|and|today|first|this time|for today),? )*(?:let(?:'|’)?s|let us|we(?:'|’)?ll|we will|i want to|i(?:'|’)?d like to|we(?:'|’)?re going to) (?:now |next |also )?(?:talk about|move on to|go on to|turn to|look at|discuss|start with|begin with) (.{3,60}?)(?:[.,?!]|$)/i,
  /^(?:(?:and|so|now|okay|ok),? )*(?:the|our) (?:next|first|second|third|fourth|fifth|last|final) (?:topic|part|type|section|point|lesson|thing) (?:is|will be|is about) (.{3,60}?)(?:[.,?!]|$)/i,
  /^(?:(?:okay|ok|so|now),? )*(?:moving on|next up|next)(?: to|,| is) (.{3,60}?)(?:[.,?!]|$)/i,
  /^(?:ngayon,? |sunod,? )?(?:pag-?uusapan|tatalakayin) (?:naman )?natin (?:ngayon )?(?:ang|ang mga|si) (.{3,60}?)(?:[.,?!]|$)/i,
]

function named(sentence: string) {
  for (const turn of turns) {
    const name = sentence.match(turn)?.[1]?.replace(/^(?:the|an?|about) /i, '').replace(/ (?:now|today|next|first)$/i, '').trim()
    if (name && contentWords(name).length > 0 && name.split(' ').length < 8) return name[0]!.toUpperCase() + name.slice(1)
  }
  return ''
}

const SPAN = 5
const LEAST = 380

/** How much two stretches of text talk about the same things, from 0 to 1. */
function alike(a: Map<string, number>, b: Map<string, number>) {
  let [dot, x, y] = [0, 0, 0]
  for (const [w, n] of a) {
    dot += n * (b.get(w) ?? 0)
    x += n * n
  }
  for (const n of b.values()) y += n * n
  return x && y ? dot / Math.sqrt(x * y) : 0
}

/**
 * Splits talk and other text without headings where its subject changes: where the words before a point and the words
 * after it have the least in common, or where the speaker says so.
 */
export function divide(parts: SourcePart[]): SourcePart[] {
  const all = parts.flatMap((p) => sentences(p.text).map((text) => ({ n: p.n, text, name: named(text), words: contentWords(text).map(stem) })))
  const total = all.reduce((n, s) => n + s.text.length, 0)
  if (all.length < SPAN * 2) return parts
  const count = (from: number, to: number) => {
    const map = new Map<string, number>()
    for (const s of all.slice(Math.max(0, from), to)) for (const w of s.words) map.set(w, (map.get(w) ?? 0) + 1)
    return map
  }
  const same = all.map((_, i) => (i ? alike(count(i - SPAN, i), count(i, i + SPAN)) : 1))
  // How far the likeness drops here, seen from the peaks on both sides.
  const depth = same.map((v, i) => {
    let [l, r] = [i, i]
    while (l > 1 && same[l - 1]! >= same[l]!) l--
    while (r < same.length - 1 && same[r + 1]! >= same[r]!) r++
    return i ? same[l]! - v + (same[r]! - v) : 0
  })
  const mean = depth.reduce((n, d) => n + d, 0) / depth.length
  const spread = Math.sqrt(depth.reduce((n, d) => n + (d - mean) ** 2, 0) / depth.length)
  const at: number[] = []
  all.reduce((n, s) => (at.push(n), n + s.text.length), 0)
  const cuts: number[] = []
  const fits = (i: number, least: number) => at[i]! >= least && total - at[i]! >= least && cuts.every((c) => Math.abs(at[c]! - at[i]!) >= least)
  all.forEach((s, i) => s.name && i && fits(i, LEAST / 2) && cuts.push(i))
  const order = depth.map((d, i) => ({ d, i })).filter(({ d }) => d > mean + spread * 0.8 && d > 0.12).sort((a, b) => b.d - a.d)
  for (const { i } of order) if (fits(i, LEAST) && cuts.length < total / 900) cuts.push(i)
  if (!cuts.length && total < LEAST * 3) return parts
  cuts.sort((a, b) => a - b)
  return [0, ...cuts].flatMap((from, k) => {
    const said = all.slice(from, cuts[k] ?? all.length)
    // The name is only known when the speaker says it. The empty titles are named later by what they talk about.
    const title = (from ? said[0]! : said.slice(0, 8).find((s) => s.name))?.name || `\u0000${k}`
    const out: SourcePart[] = []
    for (const s of said) {
      const last = out.at(-1)
      if (last?.n === s.n) last.text += ` ${s.text}`
      else out.push({ n: s.n, title, text: s.text })
    }
    return out
  })
}
