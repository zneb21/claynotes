import type { Card, Note, Part } from '../../data/db'
import { inCapitals } from '../ingest/pdfText'
import { sidesOf } from '../sides'
import { sentences, words } from '../text'
import { shape, split } from './shape'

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
const cleanTitle = (t: string) => t.replace(/\s*\((?:cont(?:inued|\.|'d)?|\d+(?:\s*(?:of|\/)\s*\d+)?)\)\s*$/i, '').trim()

/** Follows the file's own headings, terms and points. */
export function fromOutline(parts: Text[]): Block[] {
  const blocks: Block[] = []
  const lists = parts.some((p) => linesOf(p.text).some(marked))
  let title = ''
  const point = (text: string, mark: string) => blocks.push({ kind: 'item', text, mark })
  // Typed notes keep a heading and the first term under it as "LEAVES: Stomata". The titles after it are terms too.
  const glued = parts.map((p) => p.title.match(/^(\P{Ll}{3,}?): (.*\p{Ll}.*)$/u))
  const typed = glued.some((g) => g && inCapitals(g[1]!))
  for (const [at, part] of parts.entries()) {
    const name = cleanTitle(part.title)
    const count = name.match(number)?.[1]
    const pair = glued[at]
    // "1. Open by day" with "2." right under it starts a list.
    if (count && Number(part.text.match(number)?.[1]) === Number(count) + 1) point(name.replace(number, ''), `${count}.`)
    else if (typed && pair && inCapitals(pair[1]!)) {
      if (pair[1] !== title) blocks.push({ kind: 'bar', text: pair[1]! })
      blocks.push({ kind: 'term', text: pair[2]! })
      title = pair[1]!
    } else if (name && name !== title) {
      const kind = !typed ? 'title' : inCapitals(name) ? 'bar' : 'term'
      blocks.push({ kind, text: name })
      if (kind !== 'term') title = name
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
      } else if (row(line)) blocks.push({ kind: 'row', cells: line.split(' | ') })
      else if (count) point(line.replace(number, ''), `${count}.`)
      else if (bullet.test(line)) point(line.replace(bullet, ''), '-')
      else if (inCapitals(line) && line.length < 90) blocks.push({ kind: 'bar', text: line })
      else if (heads && (lists ? marked(next) : /:$/.test(line))) blocks.push({ kind: 'term', text: line })
      else if (lists || split(line) || line.length > 160 || sentences(line).length > 1) blocks.push({ kind: 'text', text: line })
      else point(line, '-')
    })
  }
  return lists ? blocks : apart(blocks)
}

/** Without bullets, nothing says that a line belongs to the term above it. Such lines go before the terms of their section. */
function apart(blocks: Block[]): Block[] {
  const out: Block[] = []
  /** Where the first "Term – meaning" of this section went, while only such lines and loose points follow. */
  let from = -1
  for (const b of blocks) {
    if (b.kind === 'item' && from >= 0) {
      out.splice(from++, 0, b)
      continue
    }
    if (b.kind !== 'text' || !split(b.text)) from = -1
    else if (from < 0) from = out.length
    out.push(b)
  }
  return out
}

/** "Why is it that leaves are green?" and "Because..." say one thing together. */
function plainly(question: string, answer: string): string | null {
  const upper = (s: string) => s[0]!.toUpperCase() + s.slice(1)
  const why = question.match(/^Why is it that (.+)\?$/)?.[1]
  if (why) return /^Because /.test(answer) ? `${upper(why)} because ${answer.slice(8)}` : `${answer.replace(/[.]$/, '')}, which is why ${why}.`
  const when = question.match(/^What happens ((?:when|if) .+)\?$/)?.[1]
  return when && !/^(?:When|If) /.test(answer) ? `${upper(when)}, ${/^\p{Lu}\p{Ll}/u.test(answer) ? answer[0]!.toLowerCase() + answer.slice(1) : answer}` : null
}

/** "Restless Earth" and "The Restless Earth" name one thing. */
const same = (a: string, b: string) => {
  const [x, y] = [a, b].map((s) => s.toLowerCase().replace(/^(?:the|an?) /, ''))
  return x === y
}

/** Turns notes written as questions back into terms and what to know about them. */
export function fromNotes(notes: Note[], length: Length): Block[] {
  const topics = new Map<string, Map<string, string[]>>()
  for (const note of notes) {
    if (note.level > length) continue
    const { front, back } = sidesOf({ front: note.question, back: note.answer })
    // The empty term holds what is true of the whole topic. It comes first.
    const topic = topics.get(note.topic) ?? new Map<string, string[]>([['', []]])
    topics.set(note.topic, topic)
    const fact = plainly(front, back)
    const term = fact || same(front, note.topic) ? '' : front
    const known = [...topic.keys()].find((k) => k.toLowerCase() === term.toLowerCase()) ?? term
    const said = topic.get(known) ?? []
    for (const text of sentences(fact ?? back)) if (!said.includes(text)) said.push(text)
    topic.set(known, said)
  }
  // The first heading of a Word file is kept with the title above it, as in "The Restless Earth: Volcanoes".
  const [title, first] = [...topics.keys()].filter((t) => t.includes(': ')).length === 1 ? ([...topics.keys()][0]!.match(/^(.{3,60}?): (.{2,60})$/)?.slice(1) ?? []) : []
  return [...topics].flatMap(([topic, terms], i) => [
    ...(i === 0 && title && first ? [{ kind: 'title' as const, text: title }, { kind: 'bar' as const, text: first }] : [{ kind: 'bar' as const, text: topic }]),
    ...[...terms].flatMap(([term, said]) => [...(term ? [{ kind: 'term' as const, text: term }] : []), ...said.map((text) => ({ kind: 'item' as const, mark: '-', text }))]),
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

export function fileTitle(name: string) {
  const title = name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' ').trim()
  return title.charAt(0).toUpperCase() + title.slice(1)
}

/** Everything one file adds to a reviewer. */
export function fromFile(file: { name: string; parts: Text[]; notes: Note[]; cards: Card[] }, length: Length): Block[] {
  const outline = isOutline(file.parts)
  let blocks = outline || !file.notes.length ? shape(fromOutline(file.parts), length) : shape(fromNotes(file.notes, length), 3)
  // Slides have one title each, which makes them the sections of a file rather than its name.
  if (!blocks.some((b) => b.kind === 'bar')) blocks = blocks.map((b) => (b.kind === 'title' ? { ...b, kind: 'bar' } : b))
  const all = [...blocks, ...fromCards(file.cards)]
  if (!all.length || all[0]!.kind === 'title') return all
  // A chapter prints its title right above the heading of its first section.
  const [first] = file.parts
  const chapter = !outline && first?.title && first.text.startsWith('# ') ? first.title : ''
  return [{ kind: 'title', text: chapter || fileTitle(file.name) }, ...all]
}
