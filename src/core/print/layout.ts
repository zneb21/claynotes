import type { Block } from './content'
import { capitals } from './shape'
import type { PageColors } from './colors'

export type Face = 'body' | 'bold' | 'title'
export type Design = 'otter' | 'simple'
/** Width of some words in points. */
export type Measure = (text: string, face: Face, size: number) => number

/** Everything is in points from the top left corner of its page. A word's `y` is its baseline. */
export type Mark =
  | { kind: 'text'; text: string; x: number; y: number; size: number; face: Face; color: string }
  | { kind: 'box'; x: number; y: number; w: number; h: number; r: number; color: string }
  | { kind: 'line'; x: number; y: number; w: number; h: number; color: string }
  /** Moulded clay, or a plain box where no picture can be made. */
  | { kind: 'clay'; x: number; y: number; w: number; h: number; r: number; color: string }
  | { kind: 'art'; name: 'otter' | 'cheer' | 'subject'; x: number; y: number; w: number; h: number }
export type Page = Mark[]

export const papers = { a4: [595, 842], short: [612, 792], long: [612, 936], b5: [516, 729] } as const
export type Paper = keyof typeof papers
export const textSizes = { small: 9, medium: 10.5, large: 12.5 } as const
export type TextSize = keyof typeof textSizes

export type Subject = { name: string; colors: PageColors; blocks: Block[] }
export type Look = { design: Design; paper: Paper; text: TextSize; name: string; course: string }

/** Room around moulded clay for its shadow, in points. */
export const SHADOW = 5
const INK = '#1f1b24'
type Word = { text: string; face: Face; w: number }
type Line = { words: Word[]; w: number }

/** Splits words that are wider than a column, such as a long web address. */
function fit(word: Word, width: number, size: number, measure: Measure): Word[] {
  if (word.w <= width) return [word]
  const out: Word[] = []
  let text = ''
  for (const c of word.text) {
    if (text && measure(text + c, word.face, size) > width) {
      out.push({ text, face: word.face, w: measure(text, word.face, size) })
      text = ''
    }
    text += c
  }
  return [...out, { text, face: word.face, w: measure(text, word.face, size) }]
}

function strongWords(text: string, strong: string[]): { text: string; bold: boolean }[] {
  const safe = strong.filter(Boolean).sort((a, b) => b.length - a.length).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const bold = new Uint8Array(text.length)
  if (safe.length) for (const m of text.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])(?:${safe.join('|')})(?![\\p{L}\\p{N}])`, 'giu'))) bold.fill(1, m.index, m.index + m[0].length)
  return [...text.matchAll(/\S+/g)].map((m) => ({ text: m[0], bold: bold.slice(m.index, m.index + m[0].length).includes(1) }))
}

export function wrap(text: string, width: number, face: Face, size: number, measure: Measure, strong: string[] = []): Line[] {
  const space = measure(' ', face, size)
  const lines: Line[] = []
  let line: Line = { words: [], w: 0 }
  for (const { text: raw, bold } of strongWords(text, strong)) {
    const own = bold ? 'bold' : face
    for (const word of fit({ text: raw, face: own, w: measure(raw, own, size) }, width, size, measure)) {
      const w = line.words.length ? line.w + space + word.w : word.w
      if (line.words.length && w > width) {
        lines.push(line)
        line = { words: [word], w: word.w }
      } else {
        line.words.push(word)
        line.w = w
      }
    }
  }
  if (line.words.length) lines.push(line)
  return lines
}

type Align = 'left' | 'center'
type Piece = { block: Block; gap: number; lines: Line[]; line: number; size: number; pad: number }

/** Sets subjects in two columns, each starting on its own page. Page numbers carry on after `before`. */
export function layOut(subjects: Subject[], look: Look, measure: Measure, before = 0): Page[] {
  return subjects.reduce<Page[]>((all, subject) => {
    let best = setSubject(subject, look, measure, before + all.length, 1)
    // A few lines alone on a last page come back when the letters are a touch smaller.
    for (const scale of [0.975, 0.95]) {
      if (best.pages.length < 2 || !best.nearlyEmpty) break
      const next = setSubject(subject, look, measure, before + all.length, scale)
      if (next.pages.length < best.pages.length) best = next
    }
    return [...all, ...best.pages]
  }, [])
}

function setSubject(subject: Subject, look: Look, measure: Measure, before: number, scale: number): { pages: Page[]; nearlyEmpty: boolean } {
  const [width, height] = papers[look.paper]
  const otter = look.design === 'otter'
  const size = textSizes[look.text] * scale
  const margin = otter ? 30 : 38
  const gutter = otter ? 16 : 26
  const column = (width - margin * 2 - gutter) / 2
  const pad = otter ? 10 : 0
  const inner = column - pad * 2
  const indent = size * 2.3
  const bottom = height - (otter ? 42 : 40)
  const pages: Page[] = []

  const { colors } = subject
  // One file that is named like its subject does not need saying twice.
  const [head, ...rest] = subject.blocks
  const blocks = head?.kind === 'title' && head.text.toLowerCase() === subject.name.toLowerCase() ? rest : subject.blocks
  let page: Page = []
  let side = 0
  let y = 0
  let top = 0
  /** Where the open section started in this column. Its panel is drawn behind once its height is known. */
  let panel: { at: number; from: number } | null = null
  const x = () => margin + side * (column + gutter)

  const put = (line: Line, at: number, room: number, base: number, s: number, color: string, align: Align) => {
    const natural = measure(' ', 'body', s)
    let left = at + (align === 'center' ? (room - line.w) / 2 : 0)
    let run: { text: string; face: Face; x: number } | null = null
    const flush = () => run && page.push({ kind: 'text', text: run.text, x: run.x, y: base, size: s, face: run.face, color })
    for (const word of line.words) {
      if (run && run.face === word.face) run.text += ` ${word.text}`
      else {
        flush()
        run = { text: word.text, face: word.face, x: left }
      }
      left += word.w + natural
    }
    flush()
  }
  const say = (text: string, at: number, base: number, s: number, face: Face, color: string) => page.push({ kind: 'text', text, x: at, y: base, size: s, face, color })
  /** Cuts words that would run past the space they have. */
  const clip = (text: string, room: number, s: number, face: Face) => {
    if (measure(text, face, s) <= room) return text
    let cut = text
    while (cut && measure(`${cut}…`, face, s) > room) cut = cut.slice(0, -1)
    return `${cut.trimEnd()}…`
  }

  const startPage = (first: boolean) => {
    page = []
    pages.push(page)
    side = 0
    const about = [look.name, look.course].filter(Boolean)
    if (otter && first) {
      const h = 92
      const from = 34
      page.push({ kind: 'clay', x: margin - 4, y: from, w: width - margin * 2 + 8, h, r: 26, color: colors.accent })
      page.push({ kind: 'art', name: 'subject', x: margin + 10, y: from + 10, w: 72, h: 72 })
      page.push({ kind: 'art', name: 'otter', x: width - margin - 116, y: from - 22, w: 108, h: 108 })
      const room = width - margin * 2 - 72 - 116 - 34
      let s = 27
      while (s > 15 && wrap(subject.name, room, 'title', s, measure).length > (s > 21 ? 1 : 2)) s -= 1
      const lines = wrap(subject.name, room, 'title', s, measure).slice(0, 2)
      const under = clip(about.join('  ·  ') || 'Reviewer', room, 10.5, 'bold')
      const tall = lines.length * s * 1.08 + 17
      let base = from + (h - tall) / 2 + s * 0.82
      for (const line of lines) {
        put(line, margin + 94, room, base, s, colors.onAccent, 'left')
        base += s * 1.08
      }
      say(under, margin + 94, base - s * 0.82 + 14, 10.5, 'bold', colors.onAccent)
      top = from + h + 16
    } else if (otter) {
      page.push({ kind: 'art', name: 'subject', x: margin, y: 20, w: 24, h: 24 })
      const right = clip(about.join('  ·  '), width / 2 - margin - 10, 9, 'bold')
      say(clip(subject.name, width / 2 - margin - 30, 11, 'title'), margin + 30, 36, 11, 'title', colors.deep)
      if (right) say(right, width - margin - measure(right, 'bold', 9), 36, 9, 'bold', colors.deep)
      top = 54
    } else {
      let base = 34
      for (const line of [...about, subject.name]) {
        say(clip(line, width - margin * 2, 8.5, 'bold'), margin, base, 8.5, 'bold', colors.deep)
        base += 10.5
      }
      top = base + 9
    }
    const n = String(before + pages.length)
    const w = measure(n, 'bold', 9)
    if (otter) page.push({ kind: 'clay', x: width / 2 - 13, y: height - 34, w: 26, h: 20, r: 10, color: colors.accent })
    say(n, width / 2 - w / 2, height - 20.8, 9, 'bold', otter ? colors.onAccent : colors.deep)
    y = top
  }
  const openPanel = () => {
    if (otter && !panel) panel = { at: page.length, from: y }
  }
  const closePanel = () => {
    if (!panel) return
    const box = { x: x(), y: panel.from, w: column, h: y + 9 - panel.from, r: 15 }
    page.splice(panel.at, 0, { kind: 'box', ...box, y: box.y + 2, color: colors.edge }, { kind: 'box', ...box, color: colors.pale })
    y += 9
    panel = null
  }
  const nextColumn = () => {
    const open = !!panel
    closePanel()
    if (side === 0) {
      side = 1
      y = top
    } else startPage(false)
    if (open) {
      openPanel()
      y += 8
    }
  }

  const prepare = (block: Block): Piece => {
    const piece = (text: string, room: number, face: Face, s: number, line: number, gap: number, p = 0, strong?: string[]): Piece => ({ block, gap, lines: wrap(text, room, face, s, measure, strong), line: s * line, size: s, pad: p })
    if (block.kind === 'title') {
      const s = size * (otter ? 1.75 : 2)
      return piece(block.text, column, 'title', wrap(block.text, column, 'title', s, measure).length > 2 ? s * 0.8 : s, 1.16, size * 0.9)
    }
    if (block.kind === 'bar') return piece(capitals(block.text), column - 16, otter ? 'title' : 'bold', size * (otter ? 1.12 : 1.04), 1.2, size * 1.1, otter ? 5.5 : 1.8)
    if (block.kind === 'term') return piece(block.text, inner, 'bold', size, 1.27, size * 0.4)
    if (block.kind === 'text') return piece(block.text, inner, 'body', size, 1.27, size * 0.2)
    if (block.kind === 'item') return piece(block.text, inner - indent, 'body', size, 1.27, size * 0.08, 0, block.strong)
    return { block, gap: 0, lines: [], line: size * 1.27, size, pad: 3.5 }
  }
  const cellsOf = (cells: string[]) => cells.map((c, i) => wrap(c, inner / cells.length - 10, i ? 'body' : 'bold', size, measure))
  const tall = (p: Piece) => (p.block.kind === 'row' ? Math.max(1, ...cellsOf(p.block.cells).map((c) => c.length)) * p.line + p.pad * 2 : p.lines.length * p.line + p.pad * 2)

  /** What must fit in a column before a piece may start there. */
  const least = (p: Piece) => (p.block.kind === 'item' || p.block.kind === 'text' ? (p.lines.length < 4 ? p.lines.length : 2) * p.line : tall(p))

  startPage(true)
  const pieces = blocks.map(prepare).filter((p) => p.block.kind === 'row' || p.lines.length)
  pieces.forEach((piece, i) => {
    const { block, lines, line } = piece
    const heading = block.kind === 'title' || block.kind === 'bar' || block.kind === 'term'
    // A heading never sits alone at the foot of a column: it moves with what it names.
    let need = piece.gap + least(piece)
    if (heading)
      for (let j = i + 1; j < pieces.length; j++) {
        const next = pieces[j]!
        const more = next.block.kind === 'title' || next.block.kind === 'bar' || next.block.kind === 'term'
        // The small spaces after a heading and at the top of a panel count too.
        need += next.gap + least(next) + size * 0.85
        if (!more) break
      }
    if (block.kind === 'title' || block.kind === 'bar') closePanel()
    const fresh = () => y <= top + 8.5
    if (y + need > bottom && !fresh()) nextColumn()
    if (!fresh()) y += piece.gap

    if (block.kind === 'title') {
      for (const l of lines) {
        y += line
        put(l, x(), column, y - line * 0.24, piece.size, colors.deep, 'center')
      }
      y += size * 0.35
      return
    }
    openPanel()
    if (block.kind === 'bar') {
      const h = tall(piece)
      if (otter) page.push({ kind: 'clay', x: x() - 1, y, w: column + 2, h, r: Math.min(13, h / 2), color: colors.accent })
      else page.push({ kind: 'line', x: x(), y, w: column, h, color: colors.tint })
      lines.forEach((l, n) => put(l, x(), column, y + piece.pad + line * n + piece.size * 0.95, piece.size, otter ? colors.onAccent : INK, 'center'))
      y += h + size * 0.25
      return
    }
    if (otter && panel?.from === y) y += 8
    if (block.kind === 'row') {
      if (pieces[i - 1]?.block.kind !== 'row' && y > top + 9) y += size * 0.5
      const cells = cellsOf(block.cells)
      const h = tall(piece)
      const w = inner / cells.length
      cells.forEach((cell, n) => {
        const left = x() + pad + w * n
        for (const [lx, ly, lw, lh] of [[left, y, w, 0.7], [left, y + h, w, 0.7], [left, y, 0.7, h], [left + w, y, 0.7, h + 0.7]] as const) page.push({ kind: 'line', x: lx, y: ly, w: lw, h: lh, color: colors.edge })
        const from = y + (h - cell.length * line) / 2
        cell.forEach((l, k) => put(l, left + 5, w - 10, from + line * k + size * 0.95, size, INK, 'center'))
      })
      y += h
      if (pieces[i + 1]?.block.kind !== 'row') y += size * 0.5
      return
    }
    const left = pad + (block.kind === 'item' ? indent : 0)
    lines.forEach((l, n) => {
      const rest = lines.length - n
      // One line of a point is never left behind by itself.
      if (y + line > bottom || (rest === 2 && lines.length > 3 && y + line * 2 > bottom && y + line <= bottom)) nextColumn()
      const base = y + size * 0.97
      if (n === 0 && block.kind === 'item') {
        if (block.mark === '-' && otter) page.push({ kind: 'box', x: x() + pad + size * 1.15, y: base - size * 0.5, w: size * 0.42, h: size * 0.42, r: size * 0.21, color: colors.deep })
        else say(block.mark, x() + pad + size * 1.75 - measure(block.mark, 'body', size), base, size, 'body', INK)
      }
      put(l, x() + left, column - pad - left, base, size, INK, 'left')
      y += line
    })
  })
  closePanel()
  const nearlyEmpty = side === 0 && y - top < (bottom - top) * 0.2
  if (otter && bottom - y > 128) {
    page.push({ kind: 'art', name: 'cheer', x: x() + column / 2 - 45, y: y + 12, w: 90, h: 90 })
    const wish = 'You can do this!'
    say(wish, x() + (column - measure(wish, 'title', 13)) / 2, y + 118, 13, 'title', colors.deep)
  }
  return { pages, nearlyEmpty }
}
