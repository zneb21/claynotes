import type { Card, Note, Part } from '../../data/db'
import { inCapitals } from '../ingest/pdfText'
import { sidesOf } from '../sides'
import { sentences, words } from '../text'

/** One piece of a printed reviewer, from the biggest heading down to a single point. */
export type Block =
  | { kind: 'title' | 'bar' | 'term' | 'text'; text: string }
  | { kind: 'item'; text: string; mark: string; strong?: string[] }
  | { kind: 'row'; cells: string[] }

export type Length = 1 | 2 | 3
type Text = Pick<Part, 'title' | 'text'>

const bullet = /^[-–•*]\s+/
const number = /^(\d{1,2})[.)]\s+/
const marked = (line: string) => bullet.test(line) || number.test(line)
/** Word can save a quotation or a comma with gaps around it. */
const tidy = (line: string) => line.replace(/([“(]) +/g, '$1').replace(/(\d) –(?=\d)/g, '$1–').replace(/ +(?=[”),;]|\.(?:\s|$))/g, '').trim()
const linesOf = (text: string) => text.split('\n').map(tidy).filter((l) => /[\p{L}\p{N}]/u.test(l) && !/^\d{1,2}[.)]$/.test(l))
const row = (line: string) => line.split(' | ').length > 1

/** Notes that are already in short points, such as slides or someone's own reviewer. They print better as they are. */
export function isOutline(parts: Text[]): boolean {
  const lines = parts.flatMap((p) => linesOf(p.text))
  const short = lines.filter((l) => l.length < 110 && !/[.!?]$/.test(l))
  return lines.length > 3 && (lines.filter(marked).length >= lines.length * 0.3 || short.length >= lines.length * 0.6)
}

/** "THE LAYERS OF EARTH Earth’s inside is..." is a heading that ran into its first line. */
const joined = /^((?:\p{Lu}[\p{Lu}'’-]*[,:&]? )+\p{Lu}[\p{Lu}'’-]+) (?=\p{Lu}[\p{Ll}’'])/u
const named = /^([\p{L}\p{N}][^:.!?]{1,44}?)(?::| [–—-]) (\S.{3,})$/u
const cleanTitle = (t: string) => t.replace(/\s*\((?:cont(?:inued|\.|'d)?|\d+(?:\s*(?:of|\/)\s*\d+)?)\)\s*$/i, '').trim()

/** Follows the file's own headings, terms and points. */
export function fromOutline(parts: Text[], length: Length): Block[] {
  const blocks: Block[] = []
  const lists = parts.some((p) => linesOf(p.text).some(marked))
  let title = ''
  let points = 0
  const point = (text: string, mark: string) => {
    if (mark !== '-' || length > 1 || points++ < 2) blocks.push({ kind: 'item', text, mark })
  }
  for (const part of parts) {
    const name = cleanTitle(part.title)
    if (name && name !== title) {
      blocks.push({ kind: 'title', text: name })
      title = name
      points = 0
    }
    const lines = linesOf(part.text).flatMap((l) => {
      const head = l.match(joined)?.[1]
      return head && words(head).length > 1 ? [head, l.slice(head.length + 1)] : [l]
    })
    lines.forEach((raw, i) => {
      const next = lines[i + 1]
      const alone = row(raw) && ![lines[i - 1], next].some((l) => l && row(l))
      const line = alone ? raw.replaceAll(' | ', ' ') : raw
      const count = line.match(number)?.[1]
      const heads = !!next && !row(line) && line.length < 64 && !/[.!?;,]$/.test(line)
      if (/^# /.test(line)) {
        title = line.slice(2)
        blocks.push({ kind: 'title', text: title })
        points = 0
      } else if (row(line)) blocks.push({ kind: 'row', cells: line.split(' | ') })
      else if (count) point(line.replace(number, ''), `${count}.`)
      else if (bullet.test(line)) point(line.replace(bullet, ''), '-')
      else if (inCapitals(line) && line.length < 90) {
        blocks.push({ kind: 'bar', text: line })
        points = 0
      } else if (heads && (lists ? marked(next) : /:$/.test(line))) {
        blocks.push({ kind: 'term', text: line })
        points = 0
      } else if (lists) {
        if (length > 1 || !/[.!?]$/.test(line)) blocks.push({ kind: 'text', text: line })
      } else {
        const [, term, meaning] = line.match(named) ?? []
        if (term && meaning) {
          blocks.push({ kind: 'term', text: term }, { kind: 'item', text: meaning, mark: '-' })
          points = 0
        } else point(line, '-')
      }
    })
  }
  // Two headings in a row: the first one names everything under the second.
  return blocks.map((b, i) => (b.kind === 'bar' && blocks[i + 1]?.kind === 'bar' ? { ...b, kind: 'title' } : b))
}

/** Turns notes written as questions back into terms and what to know about them. */
export function fromNotes(notes: Note[], length: Length): Block[] {
  const topics = new Map<string, Map<string, { text: string; strong: string[] }[]>>()
  for (const note of notes) {
    if (note.level > length) continue
    const { term, front, back } = sidesOf({ front: note.question, back: note.answer })
    const topic = topics.get(note.topic) ?? new Map<string, { text: string; strong: string[] }[]>()
    topics.set(note.topic, topic)
    const known = [...topic.keys()].find((k) => k.toLowerCase() === front.toLowerCase()) ?? front
    const said = topic.get(known) ?? []
    // The term is already in bold above its points.
    const strong = note.terms.filter((t) => !term || t.toLowerCase() !== front.toLowerCase())
    for (const text of sentences(back)) if (!said.some((s) => s.text === text)) said.push({ text, strong })
    topic.set(known, said)
  }
  return [...topics].flatMap(([topic, terms]) => [
    { kind: 'bar' as const, text: topic },
    ...[...terms].flatMap(([term, said]) => [{ kind: 'term' as const, text: term }, ...said.map((s) => ({ kind: 'item' as const, mark: '-', ...s }))]),
  ])
}

/** Cards that someone wrote themselves. The others say what the notes already say. */
export function fromCards(cards: Card[]): Block[] {
  const own = cards.filter((c) => c.source === 'you' && !c.pictureId)
  if (!own.length) return []
  return [
    { kind: 'bar', text: 'My own cards' },
    ...own.flatMap((card): Block[] => {
      const { front, back } = sidesOf(card)
      return [{ kind: 'term', text: front }, { kind: 'item', text: back, mark: '-' }]
    }),
  ]
}

export const fileTitle = (name: string) => name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' ').trim()

/** Everything one file adds to a reviewer. */
export function fromFile(file: { name: string; parts: Text[]; notes: Note[]; cards: Card[] }, length: Length): Block[] {
  const outline = isOutline(file.parts)
  let blocks = outline || !file.notes.length ? fromOutline(file.parts, length) : fromNotes(file.notes, length)
  // Slides have one title each, which makes them the sections of a file rather than its name.
  if (!blocks.some((b) => b.kind === 'bar')) blocks = blocks.map((b) => (b.kind === 'title' ? { ...b, kind: 'bar' } : b))
  const all = [...blocks, ...fromCards(file.cards)]
  if (!all.length || all[0]!.kind === 'title') return all
  return [{ kind: 'title', text: fileTitle(file.name) }, ...all]
}
