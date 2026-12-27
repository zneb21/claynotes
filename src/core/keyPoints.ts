import { define, vague } from './generate/define'
import { sentences, words } from './text'

/** One thing to remember: a term when the file names one, and a few words about it. */
export type KeyPoint = { term: string; text: string }

const upper = (s: string) => s[0]!.toUpperCase() + s.slice(1)
const tidy = (s: string) => upper(s.trim().replace(/[.;,:]+$/, ''))

/** Endings that add a reason, a contrast or an example. What comes before them is true by itself, unlike with "if" or "but". */
const extra = /(?:,? (?:because|since|even (?:when|if|though)|dahil|sapagkat)|, (?:such as|for example|which|while|whereas|tulad ng))\b(?!.*, can\b).*$/i
const second = /, (?:and|at) .*$/i
const shorten = (s: string) => {
  const cut = (from: string, tail: RegExp, least: number) => {
    const short = from.replace(tail, '')
    return words(short).length >= least ? short : from
  }
  const main = cut(s, extra, 4)
  return main.length > 100 ? cut(main, second, 6) : main
}

/** "This is known as the testing effect" names what the sentence before it said. */
const names = /^(?:this|that|it)(?: (\w+))? (?:is|are) (?:also |often |usually )?(?:called|known as|termed) (?:the |an? )?([\p{L}][\p{L} '’-]{2,40}?)(?:[.,;]|$)/iu
/** "This change from A to B is called C" says what it means itself. */
const own = /^(?:this|these) (.{16,}?) (?:is|are) (?:called|known as|termed) (?:the |an? )?([\p{L}][\p{L} '’-]{2,40}?)[.]?$/iu
/** "Metacognition is thinking about your own thinking" */
const doing = /^(?!the |an? )([\p{L}-]+(?: [\p{L}-]+)?) is (\w{2,}ing .{8,}?)[.]?$/iu
const leans = /\b(?:this|these|those) \w+/i
const cues = /\b(important|main|must|always|never|best|causes?|leads? to|results? in|strengthens?|protects?|helps?|mahalaga)\b/i

/**
 * The few things worth remembering in a stretch of text, in the file's own words.
 * Empty when the text is a list already, or too short to need this.
 */
export function keyPoints(text: string, most = 4, fewest = 2): KeyPoint[] {
  const found: (KeyPoint & { order: number; score: number })[] = []
  sentences(text.replace(/^(?:- |# .*)/gm, '')).forEach((raw, order) => {
    const s = raw.replace(/\s+/g, ' ').trim()
    if (!/[.!]["”’)]?$/.test(s) || words(s).length < 4) return
    const before = found.at(-1)
    const named = s.match(names)
    if (named) {
      if (before && !before.term && before.order === order - 1) {
        before.term = tidy(named[2]!)
        before.score += 2
      }
      return
    }
    const itself = s.match(own)
    const active = s.match(doing)
    const known = itself ? { term: itself[2]!, meaning: itself[1]! } : active && !vague.test(s) ? { term: active[1]!, meaning: active[2]! } : define(s)
    if (!known && vague.test(s)) return
    const point = known ? { term: tidy(known.term), text: tidy(shorten(known.meaning).replace(/^that /i, '')) } : { term: '', text: tidy(shorten(s)) }
    const score = (known ? 2 : 0) + (cues.test(s) ? 0.6 : 0) + (order === 0 ? 0.4 : 0) - (point.text.length > 130 ? 0.8 : 0) - (!known && leans.test(point.text) ? 1.2 : 0) - order * 0.01
    found.push({ ...point, order, score })
  })
  if (found.length < fewest) return []
  return found
    .sort((a, b) => b.score - a.score)
    .slice(0, most)
    .sort((a, b) => a.order - b.order)
    .map(({ term, text }) => ({ term, text }))
}

/** The full text in small pieces, word for word. Lines that were a list stay a list. */
export function readable(text: string): { list: boolean; pieces: string[] } {
  const lines = text.split('\n').filter((l) => l.trim()).map((l) => l.replace(/^- /, ''))
  if (lines.length > 2 && lines.every((l) => l.length < 160) && lines.filter((l) => !/[.!?]$/.test(l)).length > lines.length / 2) return { list: true, pieces: lines }
  return {
    list: false,
    pieces: lines.flatMap((line) => {
      const all = sentences(line)
      return Array.from({ length: Math.ceil(all.length / 2) }, (_, i) => all.slice(i * 2, i * 2 + 2).join(' '))
    }),
  }
}
