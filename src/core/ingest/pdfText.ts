import type { RawPart } from './types'

export type TextItem = { str: string; size: number; x: number; y: number; width: number; eol: boolean }
type Line = { text: string; size: number; y: number }

function toLines(items: TextItem[]): Line[] {
  const lines: Line[] = []
  let last: TextItem | undefined
  for (const item of items) {
    if (!item.str && !item.eol) continue
    const line = lines.at(-1)
    const sameLine = last && !last.eol && Math.abs(last.y - item.y) < Math.max(2, item.size * 0.6)
    if (line && sameLine) {
      const gap = item.x - (last!.x + last!.width)
      line.text += (gap > item.size * 0.15 && !/\s$/.test(line.text) && !/^\s/.test(item.str) ? ' ' : '') + item.str
      line.size = Math.max(line.size, item.str.trim() ? item.size : 0)
    } else if (item.str) lines.push({ text: item.str, size: item.str.trim() ? item.size : 0, y: item.y })
    last = item
  }
  return lines.map((l) => ({ ...l, text: l.text.replace(/\s+/g, ' ').trim() })).filter((l) => l.text)
}

/** Numbers are ignored so "Page 3" and "Page 4" count as the same footer. */
const shape = (line: string) => line.replace(/\d+/g, '#').toLowerCase()

/** Rebuilds readable paragraphs from positioned text, without headers and footers that repeat on most pages. */
export function pagesToParts(pages: TextItem[][]): RawPart[] {
  const all = pages.map(toLines)
  const seen = new Map<string, number>()
  for (const lines of all) for (const s of new Set([...lines.slice(0, 2), ...lines.slice(-2)].map((l) => shape(l.text)))) seen.set(s, (seen.get(s) ?? 0) + 1)
  const repeated = (l: Line) => (seen.get(shape(l.text)) ?? 0) >= Math.max(3, pages.length * 0.5) || /^(page\s*)?\d+(\s*(of|\/)\s*\d+)?$/i.test(l.text)

  return all.map((lines) => {
    const kept = lines.filter((l, i) => !((i < 2 || i >= lines.length - 2) && repeated(l)))
    const sizes = kept.flatMap((l) => Array<number>(Math.ceil(l.text.length / 10)).fill(l.size)).sort((a, b) => a - b)
    const body = sizes[Math.floor(sizes.length / 2)] ?? 0
    const top = kept.slice(0, 4)
    const biggest = Math.max(0, ...top.map((l) => l.size))
    const isTitle = (l: Line) => biggest > body * 1.12 && l.size > biggest * 0.95 && l.text.length < 120
    const start = top.findIndex(isTitle)
    let title = ''
    if (start >= 0) {
      let end = start
      while (end < kept.length && end < start + 3 && isTitle(kept[end]!)) end++
      title = kept.splice(start, end - start).map((l) => l.text).join(' ')
    }
    let text = ''
    kept.forEach((line, i) => {
      const before = kept[i - 1]
      if (!before) text = line.text
      else if (/[\p{L}]-$/u.test(text) && /^\p{Ll}/u.test(line.text)) text = text.slice(0, -1) + line.text
      else {
        const gap = Math.abs(before.y - line.y)
        const newBlock = gap > line.size * 1.9 || Math.abs(before.size - line.size) > 1 || /^[•●▪◦–*-]\s|^\d+[.)]\s/.test(line.text) || (/[.!?:]$/.test(before.text) && before.text.length < 45)
        text += (newBlock ? '\n' : ' ') + line.text
      }
    })
    return { title, text: text.replace(/^[•●▪◦]\s*/gm, '') }
  })
}
