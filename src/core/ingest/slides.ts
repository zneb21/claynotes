import { inOrder, toBlocks, toRows, marker, wordy, type Block } from './book'
import type { TextItem } from './pdfText'
import type { RawPart } from './types'

/** One box of words on a slide. Places are in points, measured up from the bottom left. */
export type Box = {
  x0: number
  x1: number
  top: number
  bottom: number
  size: number
  /** Only "title" and "body" were set up as such by the maker of the slide. Most boxes are just drawn on it. */
  role: 'title' | 'body' | 'free'
  lines: { text: string; level: number; bullet: boolean }[]
}

const words = (s: string) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w))
const textOf = (b: Box) => b.lines.map((l) => l.text).join(' ')
const shapeOf = (s: string) => s.replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().toLowerCase()
const empty = /^(?:click to (?:add|edit).*|(?:slide|page)?\s*\d+(?:\s*(?:of|\/)\s*\d+)?|(?:https?:\/\/|www\.)\S+|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|(?:source|image|photo)s?(?: credits?)?:.*|©.*)$/i
const ended = /[.!?:;]["”’)]?$/

/** The biggest short line near the top, which is what a reader takes for the title. */
function findTitle(boxes: Box[], height: number): Box | undefined {
  const set = boxes.find((b) => b.role === 'title')
  if (set) return set
  const short = boxes.filter((b) => b.lines.length < 3 && textOf(b).length < 90 && wordy(textOf(b)) && !b.lines[0]!.bullet && !/[.;,]$/.test(textOf(b)) && b.top > height * 0.55)
  const best = short.sort((a, b) => b.size - a.size || b.top - a.top)[0]
  if (!best) return undefined
  const rest = boxes.filter((b) => b !== best)
  const stands = rest.every((b) => b.size < best.size * 0.92) || rest.every((b) => b.top < best.bottom + best.size * 0.5)
  return stands ? best : undefined
}

/** Someone pressed Enter in the middle of a sentence to make it fit. */
function mend(lines: Box['lines']): Box['lines'] {
  const out: Box['lines'] = []
  for (const l of lines) {
    const last = out.at(-1)
    if (last && !l.bullet && l.level === last.level && /^\p{Ll}/u.test(l.text) && !ended.test(last.text) && words(last.text).length > 2) last.text += ` ${l.text}`
    else out.push({ ...l })
  }
  return out
}

/** Turns slides into titles and points, whether or not they were made with a proper layout. */
export function readSlides(slides: Box[][], height: number): RawPart[] {
  const seen = new Map<string, number>()
  for (const boxes of slides) for (const s of new Set(boxes.filter((b) => b.role !== 'title').map((b) => shapeOf(textOf(b))))) seen.set(s, (seen.get(s) ?? 0) + 1)
  const often = Math.max(3, slides.length * 0.4)
  return slides.map((all) => {
    const boxes = all
      .map((b) => ({ ...b, lines: b.lines.filter((l) => /[\p{L}\p{N}]/u.test(l.text) && !empty.test(l.text)) }))
      .filter((b) => b.lines.length && (b.role === 'title' || (seen.get(shapeOf(textOf(b))) ?? 0) < often))
    const title = findTitle(boxes, height)
    let rest = boxes.filter((b) => b !== title)
    // Short words scattered over a picture name its parts. Without the picture they say nothing.
    const labels = rest.filter((b) => b.role === 'free' && b.lines.length === 1 && !b.lines[0]!.bullet && words(textOf(b)).length < 4 && !/[:=–]/.test(textOf(b)) && !headOf(b, rest))
    const said = rest.filter((b) => !labels.includes(b)).reduce((n, b) => n + words(textOf(b)).length, 0)
    rest = rest.filter((b) => !labels.includes(b) || (said < 12 ? wordy(textOf(b)) : labels.length < 3 && wordy(textOf(b))))

    const ordered = inOrder(rest)
    const lines: string[] = []
    const first = ordered[0]?.lines[0]
    let name = title ? title.lines.map((l) => l.text).join(' ') : ''
    if (!title && first && first.text.length < 70 && !first.bullet && ordered.flatMap((b) => b.lines).length > 1) {
      name = first.text
      ordered[0] = { ...ordered[0]!, lines: ordered[0]!.lines.slice(1) }
    }
    const flat = ordered.flatMap((b) => {
      const under = headOf(b, rest)
      const over = rest.some((o) => o !== b && headOf(o, rest) === b)
      return mend(b.lines).map((l) => ({ ...l, head: !!under, bullet: l.bullet || over, box: b }))
    })
    flat.forEach((l, i) => {
      const next = flat[i + 1]
      const parent = l.head || (!!next && next.box === l.box && next.level > l.level && words(l.text).length < 11 && !/[.;,]$/.test(l.text))
      lines.push((!parent && (l.bullet || l.level > 0) ? '- ' : '') + l.text)
    })
    return { title: name.trim(), text: lines.join('\n') }
  })
}

/** The list right under a short line such as "Advantages", when that is what the line is for. */
function headOf(b: Box, all: Box[]): Box | undefined {
  if (b.lines.length !== 1 || b.lines[0]!.bullet || words(textOf(b)).length > 7 || /[.;,]$/.test(textOf(b)) || !wordy(textOf(b))) return undefined
  return all.find((o) => {
    const shared = Math.min(o.x1, b.x1) - Math.max(o.x0, b.x0)
    const gap = b.bottom - o.top
    return o !== b && shared > Math.min(o.x1 - o.x0, b.x1 - b.x0) * 0.6 && gap > -b.size * 0.6 && gap < b.size * 1.8 && (o.lines.length > 1 || words(textOf(o)).length > 7)
  })
}

/** The same boxes for slides that were saved as a PDF, where only the place and size of the letters are known. */
export function boxesFrom(items: TextItem[]): Box[] {
  const boxes: (Box & { last: Block })[] = []
  for (const b of inOrder(toBlocks(toRows(items)))) {
    const lines: Box['lines'] = []
    b.segs.forEach((s, i) => {
      const before = b.segs[i - 1]
      const bullet = marker.test(s.text) || /^[➢➤►▶✓✔❖■□»]/u.test(s.text)
      const text = s.text.replace(/^(?:[•●▪◦–*-]|[➢➤►▶✓✔❖■□»])\s*/u, '')
      const runs = before && !bullet && !ended.test(before.text) && before.x1 > b.x1 - (b.x1 - b.x0) * 0.2 && (/^\p{Ll}/u.test(text) || /(?:,|\b(?:and|or|of|the|an?|in|to|for|with|by|from|at|on|ng|sa|ang|na|at))$/i.test(before.text))
      if (runs) lines.at(-1)!.text += ` ${text}`
      else lines.push({ text, level: 0, bullet })
    })
    const last = boxes.at(-1)
    // Every point of a list comes as its own block.
    if (last && lines[0]!.bullet && last.lines.at(-1)!.bullet && Math.abs(b.x0 - last.x0) < b.size * 5 && last.bottom - b.top < b.size * 2.2 && last.bottom > b.bottom) {
      const level = b.x0 > last.x0 + b.size * 0.7 ? 1 : 0
      last.lines.push(...lines.map((l) => ({ ...l, level })))
      last.bottom = b.bottom
      last.x1 = Math.max(last.x1, b.x1)
      last.last = b
    } else boxes.push({ x0: b.x0, x1: b.x1, top: b.top, bottom: b.bottom, size: b.size, role: 'free', lines, last: b })
  }
  return boxes
}
