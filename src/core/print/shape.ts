import { define, vague } from '../generate/define'
import { inCapitals } from '../ingest/pdfText'
import { contentWords, isStop, sentences, stem, words } from '../text'
import type { Block, Length } from './content'

/**
 * Gives every reviewer the same build, however its file was written: a short title, a bar for each section,
 * bold terms, and points under them. Nothing long is ever set as a heading, and paragraphs become points.
 */

type Item = Extract<Block, { kind: 'item' }>
/** A sentence from a paragraph. Only the most useful ones are kept, unless everything is wanted. */
type Loose = Item & { score?: number }
type Piece = Exclude<Block, Item> | Loose

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const numbered = /^(\d+)(?:\.(\d+))?((?:\.\d+)*)[.)]?\s+(?=\p{Lu})/u
/** Lines a printed page carries that say nothing to review. */
const furniture = /^(?:(?:[Ff]igure|FIGURE|[Ff]ig\.?|FIG\.?|[Tt]able|TABLE)\s+\d+(?:[.-]\d+)*[.:–-]?(?:\s+\p{Lu}.*)?|(?:©|[Cc]opyright ©|All rights reserved).*|(?:https?:\/\/|www\.)\S+|[Pp]age \d+)$/u

/** Short enough to be a heading, and not a sentence. */
export const headingLike = (text: string) => {
  const plain = text.replace(numbered, '')
  return plain.length <= 90 && words(plain).length <= 12 && !/[.;,]$/.test(plain) && !/[.!?]["”’)]? \p{Lu}/u.test(plain) && !/^\p{Ll}{2}/u.test(plain)
}

/** "MARIE CURIE (1898) – found radium" and "Osmosis: water moving..." say a term and then something about it. */
const dashed = /^([\p{Lu}\p{N}][^.!?:]{1,70}?)(?:\s+[–—-]+\s+|:\s+)(\S.{3,})$/u
const shouted = /^((?:(?:\p{Lu}[\p{Lu}\p{N}'’.-]*|&|\([^)]{1,20}\)),?\s+)+)(\p{Ll}.{8,})$/u
export function split(line: string): [string, string] | null {
  const loud = line.match(shouted)
  if (loud && inCapitals(loud[1]!) && words(loud[1]!).length <= 8) return [loud[1]!.trim(), upper(loud[2]!)]
  const said = line.match(dashed)
  if (!said || words(said[1]!).length > 7 || (isStop(words(said[1]!)[0] ?? '') && !/^the\b/i.test(said[1]!))) return null
  const meaning = said[2]!
  return [said[1]!, upper(meaning)]
}

/** Finds how the file itself writes a word, so that "DNA AND PROTEINS" becomes "DNA and Proteins". */
function writer(blocks: Block[]) {
  const forms = new Map<string, Map<string, number>>()
  for (const b of blocks) {
    const text = 'text' in b ? b.text : b.cells.join(' ')
    if (!/\p{Ll}/u.test(text)) continue
    for (const m of text.matchAll(/(?<=\p{Ll}[,;)]? )[\p{L}][\p{L}\p{N}’'-]*/gu)) {
      const known = forms.get(m[0].toLowerCase()) ?? new Map<string, number>()
      forms.set(m[0].toLowerCase(), known.set(m[0], (known.get(m[0]) ?? 0) + 1))
    }
  }
  const usual = (word: string) => [...(forms.get(word.toLowerCase()) ?? [])].sort((a, b) => b[1] - a[1])[0]?.[0]
  return (text: string) => {
    if (!inCapitals(text)) return text
    let first = true
    return text.replace(/\p{L}[\p{L}\p{N}’']*/gu, (word) => {
      const start = first
      first = false
      const low = word.toLowerCase()
      if (!start && isStop(low)) return low
      if (/^[IVX]+$/.test(word)) return word
      const seen = usual(word)
      if (seen && seen !== low) return upper(seen)
      return !seen && word.length < 5 && !/[AEIOUY]/.test(word) ? word : upper(low)
    })
  }
}

/** Capitals for a section bar, leaving names such as "mRNA" and "pH" as they are. */
export const capitals = (text: string) => text.replace(/\S+/g, (w) => (/^\P{L}*\p{Ll}\p{Lu}/u.test(w) ? w : w.toUpperCase()))

const cues = /\b(?:because|therefore|which is why|important|main|must|always|never|causes?|results? in|leads? to|unlike|whereas|however|called|known as|dahil|kaya|mahalaga|tinatawag)\b/i

export function shape(blocks: Block[], length: Length): Block[] {
  const write = writer(blocks)
  const often = new Map<string, number>()
  for (const b of blocks) if ('text' in b) for (const w of contentWords(b.text).map(stem)) often.set(w, (often.get(w) ?? 0) + 1)
  const score = (sentence: string, first: boolean) => {
    const list = contentWords(sentence).map(stem)
    const weight = list.reduce((n, w) => n + Math.log(1 + (often.get(w) ?? 0)), 0) / (4 + list.length)
    return weight + (define(sentence) ? 1.2 : 0) + (cues.test(sentence) ? 0.45 : 0) + (first ? 0.35 : 0) - (vague.test(sentence) ? 0.8 : 0) - (sentence.length > 240 ? 0.4 : 0) - (sentence.endsWith('?') ? 1 : 0)
  }

  // 1. Every line becomes one of the pieces a page is built from.
  const flat: Piece[] = []
  const paragraph = (text: string) => {
    const said = sentences(text)
    said.forEach((s, i) => flat.push({ kind: 'item', mark: '-', text: s, ...(/[.!?]["”’)]?$/.test(s) && { score: score(s, i === 0) }) }))
  }
  const named = (text: string) => {
    const pair = split(text)
    if (!pair) return false
    flat.push({ kind: 'term', text: write(pair[0]) })
    for (const s of sentences(pair[1])) flat.push({ kind: 'item', mark: '-', text: s })
    return true
  }
  blocks.forEach((b, i) => {
    if (b.kind === 'row') return void flat.push(b)
    const before = flat.at(-1)
    // A page can end in the middle of a sentence.
    if ((b.kind === 'text' || b.kind === 'title') && /^\p{Ll}/u.test(b.text) && !/^\p{Ll}\p{Lu}/u.test(b.text) && before?.kind === 'item' && !/[.!?:]$/.test(before.text)) {
      const whole = `${before.text} ${b.text}`
      flat.pop()
      if (before.mark === '-' && sentences(whole).length > 1) paragraph(whole)
      else flat.push({ ...before, text: whole })
      return
    }
    if (furniture.test(b.text)) return
    if (b.kind === 'item') {
      const loud = b.text.match(/^(\P{Ll}{6,50}?)\s+[–—-]\s/u)?.[1]
      const strong = loud && inCapitals(loud) ? [...(b.strong ?? []), loud] : b.strong
      const said = b.mark === '-' && b.text.length > 160 ? sentences(b.text) : [b.text]
      for (const text of said) flat.push({ ...b, text, ...(strong && { strong }) })
      return
    }
    if (b.kind !== 'text') {
      // Two headings on neighbouring lines can be read as one.
      const heads = b.kind === 'term' ? [b.text] : b.text.split(/\s+(?=\d+\.\d+(?:\.\d+)*\.? \p{Lu})/u)
      for (const text of heads) {
        const n = text.match(numbered)
        if (!headingLike(text)) {
          if (!named(text)) paragraph(text)
        } else if (b.kind === 'term') flat.push({ kind: 'term', text: write(text) })
        else {
          const kind = n?.[2] ? (Number(n[2]) || n[3] ? 'bar' : 'title') : b.kind
          flat.push({ kind, text })
        }
      }
      return
    }
    const next = blocks[i + 1]
    if (/^\d+\.\d+/.test(b.text) && numbered.test(b.text) && headingLike(b.text)) flat.push({ kind: 'bar', text: b.text })
    else if (/:$/.test(b.text) && b.text.length < 160 && next && (next.kind === 'item' || next.kind === 'row')) flat.push(b)
    else if (!named(b.text)) paragraph(b.text)
  })

  // 2. Headings must have something under them, and one level must not take the place of another.
  const isHead = (p?: Piece) => p?.kind === 'title' || p?.kind === 'bar'
  let list = flat.filter((p, i) => !(isHead(p) && isHead(flat[i - 1]) && 'text' in p && p.text.toLowerCase() === (flat[i - 1] as { text: string }).text.toLowerCase()))
  // Slides give every page a title. Then the titles are the sections.
  const count = (kind: Block['kind']) => list.filter((p) => p.kind === kind).length
  if (count('title') > 3 && count('title') > count('bar')) list = list.map((p) => (p.kind === 'title' ? { ...p, kind: 'bar' } : p))
  const out: Piece[] = []
  for (let i = 0; i < list.length; i++) {
    const p = list[i]!
    if (p.kind === 'bar' && list[i + 1]?.kind === 'bar') {
      let end = i
      while (list[end + 1]?.kind === 'bar') end++
      const run = list.slice(i, end + 1) as { kind: 'bar'; text: string }[]
      const last = list[end + 1]
      // A list written in capitals looks like a row of headings.
      if (run.length > 2) {
        const keep = last && last.kind !== 'title' ? run.length - 1 : run.length
        out.push(run[0]!, ...run.slice(1, keep).map((r) => ({ kind: 'item' as const, mark: '-', text: write(r.text) })))
        if (keep < run.length) out.push(run.at(-1)!)
      } else if (last && last.kind !== 'title') out.push({ kind: 'title', text: run[0]!.text }, run[1]!)
      i = end
    } else if (p.kind === 'title' && list[i + 1]?.kind === 'title') continue
    else if (isHead(p) && (!list[i + 1] || (p.kind === 'bar' && list[i + 1]!.kind === 'title'))) continue
    else if (p.kind === 'term' && !(list[i + 1]?.kind === 'item' || list[i + 1]?.kind === 'text' || list[i + 1]?.kind === 'row')) out.push({ kind: 'item', mark: '-', text: p.text })
    else out.push(p)
  }

  // 3. A table needs two rows that match. Wide ones do not fit half a page, so they become points.
  const rows = out.map((p, i): Piece => {
    if (p.kind !== 'row') return p
    const like = [out[i - 1], out[i + 1]].some((o) => o?.kind === 'row' && o.cells.length === p.cells.length)
    if (like && p.cells.length <= 4) return p
    return { kind: 'item', mark: '-', text: p.cells.join(' – ') }
  })

  // 4. How much is kept.
  const final: Block[] = []
  let points: Loose[] = []
  const flush = () => {
    const loose = points.filter((p) => p.score !== undefined)
    const most = length === 3 ? loose.length : Math.max(length, Math.ceil(loose.length * (length === 1 ? 0.12 : 0.3)))
    const kept = new Set([...loose].sort((a, b) => b.score! - a.score!).slice(0, most))
    const known: Block[] = []
    let plain = 0
    for (const p of points) {
      const { score: loosely, ...item } = p
      if (loosely === undefined) {
        if (length === 1 && item.mark === '-' && plain++ >= 2) continue
        final.push(item)
      } else if (kept.has(p)) {
        const found = define(item.text)
        if (found && !vague.test(item.text) && words(found.term).length <= 5 && found.meaning.length > item.text.length * 0.6) known.push({ kind: 'term', text: upper(found.term) }, { ...item, text: upper(found.meaning) })
        else final.push(item)
      }
    }
    // What a paragraph defines comes after what it says in general, so that no point sits under the wrong term.
    final.push(...known)
    points = []
  }
  for (const p of rows) {
    if (p.kind === 'item') {
      points.push(p)
      continue
    }
    flush()
    final.push(p.kind === 'title' ? { ...p, text: write(p.text) } : p)
  }
  flush()
  // The term above already says what "is the..." is about.
  return final.map((b, i) => (b.kind === 'item' && final[i - 1]?.kind === 'term' ? { ...b, text: upper(b.text.replace(/^(?:is|are) (?=(?:an?|the) )/i, '')) } : b))
}
