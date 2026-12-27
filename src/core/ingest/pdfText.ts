import { readBook } from './book'
import { boxesFrom, readSlides } from './slides'
import type { RawPart } from './types'

export type TextItem = { str: string; size: number; x: number; y: number; width: number; eol: boolean; font?: string }
type Line = {
  text: string
  size: number
  x: number
  y: number
  /** Empty when the line mixes fonts. */
  font: string
  /** Where the last cell starts, when the line may be the row of a table. */
  cell?: number | undefined
  /** Ends in a hyphen that belongs to the word, such as "self-". */
  hyphen: boolean
}

const bullet = /^[•●▪◦–*-]\s/gm
const marker = /^(?:[•●▪◦–*-]|\d+[.)])\s/
/** Only a bullet or number so far. */
const lone = /^\s*(?:[•●▪◦–*-]|\d+[.)])?\s*$/

function toLines(items: TextItem[]): Line[] {
  const lines: Line[] = []
  const said = items.filter((i) => i.str.trim())
  // Word saves "self-made" as three pieces with gaps between them. A real dash is part of a longer piece, unless every word is its own piece.
  const pieces = said.filter((i) => /\S\s+\S/.test(i.str)).length > said.length * 0.25
  let last: TextItem | undefined
  let glue = false
  for (const item of items) {
    if (!item.str && !item.eol) continue
    const line = lines.at(-1)
    const sameLine = last && !last.eol && Math.abs(last.y - item.y) < Math.max(2, item.size * 0.6)
    const words = !!item.str.trim()
    if (line && sameLine) {
      const gap = item.x - (last!.x + last!.width)
      if (pieces && item.str.trim() === '-' && !lone.test(line.text)) {
        line.text = `${line.text.replace(/[\s|]+$/, '')}-`
        glue = line.hyphen = true
      } else if (!glue || words) {
        // A wide hole in a line is often the space between two cells of a table.
        const hole = !lone.test(line.text) && (words ? gap : item.width) > line.size * 2.6
        if (hole && !/\|\s*$/.test(line.text)) line.text = `${line.text.trimEnd()} | `
        if (words && /\|\s*$/.test(line.text)) line.cell = item.x
        if (words && (item.font ?? '') !== line.font) line.font = ''
        line.text += (!glue && gap > item.size * 0.15 && !/\s$/.test(line.text) && !/^\s/.test(item.str) ? ' ' : '') + (glue ? item.str.trimStart() : item.str)
        if (words) glue = line.hyphen = false
      }
      line.size = Math.max(line.size, words ? item.size : 0)
    } else if (item.str) {
      lines.push({ text: item.str, size: words ? item.size : 0, x: item.x, y: item.y, font: item.font ?? '', hyphen: false })
      glue = false
    }
    last = item
  }
  return lines.map((l) => ({ ...l, text: l.text.replace(/\s+/g, ' ').replace(/\s*\|\s*$/, '').trim() })).filter((l) => l.text)
}

/** Numbers are ignored so "Page 3" and "Page 4" count as the same footer. */
const shape = (line: string) => line.replace(/\d+/g, '#').toLowerCase()

/** A heading in capitals, which starts a new block even when the lines around it are evenly spaced. */
export const inCapitals = (line: string) => !/\p{Ll}/u.test(line) && (line.match(/\p{Lu}/gu)?.length ?? 0) > 5

/** Justified text has holes too, but only the rows of a table have them in the same place. */
function keepRows(lines: Line[]): Line[] {
  return lines.map((l, i) => {
    if (l.cell === undefined) return l
    const near = lines.slice(Math.max(0, i - 4), i + 5)
    const table = !marker.test(l.text) && near.some((o) => o !== l && o.cell !== undefined && !marker.test(o.text) && Math.abs(o.cell - l.cell!) < l.size * 2.2)
    return table ? l : { ...l, cell: undefined, text: l.text.replaceAll(' | ', ' ') }
  })
}

/**
 * Rebuilds readable paragraphs from positioned text, without headers and footers that repeat on most pages.
 * `marks` keeps every bullet as "- ", bigger lines as "# " and table cells apart, for telling a term from the points under it.
 * `slides` is the height of the pages when they are wider than tall.
 */
export function pagesToParts(pages: TextItem[][], marks = false, slides = 0): RawPart[] {
  const book = readBook(pages)
  if (book) return book
  if (slides) return readSlides(pages.map(boxesFrom), slides)
  const all = pages.map(toLines)
  const seen = new Map<string, number>()
  for (const lines of all) for (const s of new Set([...lines.slice(0, 3), ...lines.slice(-2)].map((l) => shape(l.text)))) seen.set(s, (seen.get(s) ?? 0) + 1)
  const repeated = (l: Line) => (seen.get(shape(l.text)) ?? 0) >= Math.max(3, pages.length * 0.5) || /^(page\s*)?\d+(\s*(of|\/)\s*\d+)?$/i.test(l.text)

  const middle = (lines: Line[]) => {
    const sizes = lines.flatMap((l) => Array<number>(Math.ceil(l.text.length / 10)).fill(l.size)).sort((a, b) => a - b)
    return sizes[Math.floor(sizes.length / 2)] ?? 0
  }
  const usual = middle(all.flat())

  return all.map((lines) => {
    const kept = keepRows(lines.filter((l, i) => !((i < 2 || (i === 2 && lines.slice(0, 2).every(repeated)) || i >= lines.length - 2) && repeated(l))))
    const body = middle(kept)
    const top = kept.slice(0, 4)
    const biggest = Math.max(0, ...top.map((l) => l.size))
    const isTitle = (l: Line) => biggest > body * 1.12 && l.size > biggest * 0.95 && l.text.length < 120
    const start = top.findIndex(isTitle)
    let title = ''
    if (start >= 0) {
      let end = start
      while (end < kept.length && end < start + 4 && isTitle(kept[end]!)) end++
      // Four lines in larger letters are a paragraph, not a title.
      if (end < start + 4) title = kept.splice(start, end - start).map((l) => l.text).join(' ')
    }
    const large = (l?: Line) => !!l && l.size > Math.max(body, usual) * 1.12 && l.text.length < 120
    const headings = new Set<Line>()
    for (let i = 0; marks && i < kept.length; i++) {
      const from = i
      while (large(kept[i]) && large(kept[i + 1]) && Math.abs(kept[i]!.size - kept[i + 1]!.size) <= 1 && Math.abs(kept[i]!.y - kept[i + 1]!.y) <= kept[i + 1]!.size * 1.9) i++
      if (large(kept[from]) && i - from < 3) for (const l of kept.slice(from, i + 1)) headings.add(l)
    }
    const big = (l: Line) => headings.has(l)
    let text = ''
    /** Where the bullet of the current block starts, or -1 outside a list. */
    let list = -1
    /** Where the last cell of the current table row starts, or -1 outside a table. */
    let row = -1
    kept.forEach((line, i) => {
      const before = kept[i - 1]
      const marked = marker.test(line.text)
      const gap = before ? Math.abs(before.y - line.y) : 0
      const wide = gap > line.size * 1.9
      const nextColumn = !!before && line.y > before.y + before.size * 3
      // Back at the edge of the page after a point: the point is over.
      const outdented = list >= 0 && !marked && !nextColumn && line.x < list + 2
      const inList = list >= 0 && !marked && !outdented && !wide
      const cells = line.cell !== undefined && !inList
      const words = cells && marks ? line.text : line.text.replaceAll(' | ', ' ')
      const inCell = marks && !!before && row >= 0 && !nextColumn && !cells && !marked && !wide && line.x > row - line.size * 2
      if (!before) text = (big(line) ? '# ' : '') + words
      else if (inCell) text += ` ${words}`
      else if (before.hyphen && !marked) text += words
      else if (/[\p{L}]-$/u.test(text) && /^\p{Ll}/u.test(line.text)) text = text.slice(0, -1) + words
      else {
        const carriesOn = nextColumn && /^\p{Ll}/u.test(line.text) && !/[.!?:]$/.test(before.text)
        const otherFont = marks && !!before.font && !!line.font && before.font !== line.font && !inList && !/^\p{Ll}/u.test(line.text)
        const sizeChanged = Math.abs(before.size - line.size) > 1
        const title = big(line) && big(before) && !sizeChanged && !wide
        const newBlock =
          !carriesOn &&
          !title &&
          (wide || outdented || otherFont || (marks && (cells || row >= 0)) || inCapitals(line.text) !== inCapitals(before.text) || sizeChanged || marked || (/[.!?:]$/.test(before.text) && before.text.length < 45))
        text += (newBlock ? '\n' : ' ') + (newBlock && big(line) ? '# ' : '') + words
      }
      if (!inCell) row = cells ? line.cell! : -1
      if (marked) list = line.x
      else if (!inList) list = -1
    })
    return { title, text: marks ? text.replace(bullet, '- ') : text.replace(/^[•●▪◦]\s*/gm, '') }
  })
}
