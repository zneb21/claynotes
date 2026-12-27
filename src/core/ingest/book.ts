import type { TextItem } from './pdfText'
import type { RawPart } from './types'

/**
 * Reads printed pages, such as a textbook, the way a person does. It looks at where the words stand, not at the order
 * they are stored in: columns are followed from top to bottom, and labels inside diagrams, captions, page headers and
 * small print are left out. Slides and typed lists are not printed like this, so for those it returns null.
 */

type Seg = { text: string; x0: number; x1: number; y: number; size: number; font: string; pure: boolean; sum: number }
type Kind = 'text' | 'head' | 'item' | 'line' | 'caption' | 'other'
export type Block = { segs: Seg[]; x0: number; x1: number; top: number; bottom: number; size: number; font: string; lead: number; kind: Kind; chars: number }

export const marker = /^(?:[•●▪◦–*-]|\d{1,2}[.)])(?:\s|$)/
const lone = /^(?:[•●▪◦–*-]|\d{1,2}[.)])$/
const captioned = /^(?:figures?|fig\.|tables?|plates?|photos?|charts?|exhibits?|diagrams?|illustrations?|maps?|graphs?|larawan|talahanayan)\s*\d/i
const ended = /[.!?:]["”’)\]]?$/
const letters = (s: string) => s.match(/\p{L}/gu)?.length ?? 0
/** A word somebody could look up, which "5′", "P" and "A B C" are not. */
export const wordy = (s: string) => /\p{L}{3}/u.test(s)
const between = (a: number, x: number, b: number) => a <= x && x <= b

function middle(list: number[]) {
  const sorted = [...list].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)] ?? 0
}

/** Joins pieces that touch into lines, and keeps apart lines that only happen to be level with each other. */
export function toRows(items: TextItem[]): Seg[][] {
  const words = items.filter((i) => i.str.trim() && i.size > 1).sort((a, b) => b.y - a.y || a.x - b.x)
  const rows: { y: number; size: number; items: TextItem[] }[] = []
  for (const it of words) {
    const row = rows.at(-1)
    if (row && Math.abs(row.y - it.y) < 0.42 * Math.max(row.size, it.size)) {
      row.items.push(it)
      if (it.size > row.size) [row.size, row.y] = [it.size, it.y]
    } else rows.push({ y: it.y, size: it.size, items: [it] })
  }
  return rows.map((row) => {
    const segs: (Seg & { fonts: Map<string, number>; ys: [number, number] })[] = []
    for (const it of row.items.sort((a, b) => a.x - b.x)) {
      const text = it.str.replace(/\s+/g, ' ')
      const n = text.trim().length
      const last = segs.at(-1)
      const gap = last ? it.x - last.x1 : 0
      // The same words printed twice make a shadow.
      if (last && it.x < last.x1 - it.size * 0.5 && last.text.endsWith(text.trim())) continue
      const size = last ? Math.max(last.size, it.size) : it.size
      const least = last ? Math.min(last.size, it.size) : it.size
      const raised = !!last && Math.abs(it.y - last.y) > size * 0.06
      // Small raised numbers touch their word. Anything else in another size, or a little higher, is a neighbour.
      const reach = raised || size > least * 1.15 ? least * 0.45 : size * 1.1
      if (last && gap < reach && gap > -size * 1.2 && size < least * 1.8 && !(raised && size < least * 1.1)) {
        last.text += (!/\s$/.test(last.text) && !/^\s/.test(text) && (!it.font || gap > size * (raised ? 0.3 : 0.13)) ? ' ' : '') + text
        last.x1 = Math.max(last.x1, it.x + it.width)
        if (n > last.ys[1]) [last.y, last.size, last.ys] = [it.y, it.size, [it.y, n]]
        last.fonts.set(it.font ?? '', (last.fonts.get(it.font ?? '') ?? 0) + n)
        last.sum += n
      } else segs.push({ text, x0: it.x, x1: it.x + it.width, y: it.y, size: it.size, font: '', pure: true, sum: n, fonts: new Map([[it.font ?? '', n]]), ys: [it.y, n] })
    }
    return segs.map(({ fonts, text, x0, x1, y, size, sum }) => {
      const [font, n] = [...fonts].sort((a, b) => b[1] - a[1])[0]!
      return { text: text.trim(), x0, x1, y, size, sum, font, pure: n >= sum * 0.85 }
    })
  })
}

const join = (a: Seg, b: Seg): Seg => ({ ...(a.sum >= b.sum ? a : b), text: `${a.text} ${b.text}`, x0: a.x0, x1: b.x1, sum: a.sum + b.sum, pure: a.pure && b.pure && a.font === b.font })

/** A wide hole in a stretched line is only a space when the lines around it run straight across it. */
function mend(rows: Seg[][]): Seg[][] {
  return rows.map((row, at) => {
    const out: Seg[] = []
    for (const seg of row) {
      const last = out.at(-1)
      const gap = last ? seg.x0 - last.x1 : Infinity
      const size = seg.size
      let joins = !!last && lone.test(last.text) && gap < size * 5
      if (last && !joins && gap < size * 3.2 && Math.abs(last.size - size) < size * 0.1) {
        let across = 0
        for (const near of [rows[at - 2], rows[at - 1], rows[at + 1], rows[at + 2]]) {
          if (!near || Math.abs(near[0]!.y - seg.y) > size * 3.4) continue
          if (near.some((s) => s.x0 < last.x1 - size && s.x1 > seg.x0 + size && Math.abs(s.size - size) < size * 0.1)) across++
          else if (near.some((s) => s.x0 >= last.x1) && near.some((s) => s.x1 <= seg.x0)) across--
        }
        joins = across > 0
      }
      if (joins) out[out.length - 1] = join(last!, seg)
      else out.push(seg)
    }
    return out
  })
}

const overlap = (a: { x0: number; x1: number }, b: { x0: number; x1: number }) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)

export function toBlocks(rows: Seg[][]): Block[] {
  const blocks: Block[] = []
  let open: Block[] = []
  for (const row of rows)
    for (const seg of row) {
      open = open.filter((b) => b.bottom - seg.y < Math.max(b.size, seg.size) * 3)
      const fits = open.filter((b) => {
        const last = b.segs.at(-1)!
        const gap = last.y - seg.y
        if (gap < seg.size * 0.5 || Math.abs(b.size - seg.size) > b.size * 0.08) return false
        if (gap > (b.lead ? b.lead * 1.22 : seg.size * 1.85)) return false
        if (seg.pure && last.pure && seg.font !== last.font && b.segs.every((s) => s.pure && s.font === last.font)) return false
        if (marker.test(seg.text) || captioned.test(seg.text)) return false
        return overlap(b, seg) > Math.min(b.x1 - b.x0, seg.x1 - seg.x0) * 0.5
      })
      const best = fits.sort((a, b) => a.bottom - b.bottom || overlap(b, seg) - overlap(a, seg))[0]
      if (best) {
        best.lead = best.lead || best.segs.at(-1)!.y - seg.y
        best.segs.push(seg)
        best.x0 = Math.min(best.x0, seg.x0)
        best.x1 = Math.max(best.x1, seg.x1)
        best.bottom = seg.y
        best.chars += seg.text.length
      } else {
        const block: Block = { segs: [seg], x0: seg.x0, x1: seg.x1, top: seg.y + seg.size, bottom: seg.y, size: seg.size, font: seg.font, lead: 0, kind: 'other', chars: seg.text.length }
        blocks.push(block)
        open.push(block)
      }
    }
  return blocks
}

const wholeText = (b: Block) => b.segs.map((s) => s.text).join(' ')
/** Lines that run on into each other, as sentences do. */
function isProse(b: Block) {
  const n = b.segs.length
  const long = b.chars / n
  if (n < 2 || long < (n === 2 ? 44 : 24) || !/\p{Ll}{2,} \p{Ll}{2,}/u.test(wholeText(b))) return false
  return b.segs.slice(0, -1).filter((s) => s.x1 > b.x1 - (b.x1 - b.x0) * 0.25).length >= (n - 1) * 0.6
}

/** One block comes before another when it stands above it, or in a column to its left. */
export function inOrder<T extends { x0: number; x1: number; top: number; bottom: number }>(blocks: T[]): T[] {
  const left = [...blocks].sort((a, b) => b.top - a.top || a.x0 - b.x0)
  const above = (a: T, b: T) => overlap(a, b) > 0 && a.top > b.top
  const before = (a: T, b: T) => {
    if (above(a, b)) return true
    if (overlap(a, b) > 0 || a.x1 > b.x0 + 1) return false
    // A wide block between them ends the columns, so what stands above it is read first.
    return !left.some((c) => c !== a && c !== b && overlap(c, a) > 0 && overlap(c, b) > 0 && ((c.top < b.bottom && c.bottom > a.top) || (c.top < b.bottom && c.top > a.bottom + 1 && c.bottom > a.top)))
  }
  const need = new Map(left.map((b) => [b, left.filter((a) => a !== b && before(a, b))]))
  const out: T[] = []
  const done = new Set<T>()
  while (out.length < left.length) {
    const next = left.find((b) => !done.has(b) && need.get(b)!.every((a) => done.has(a))) ?? left.find((b) => !done.has(b))!
    out.push(next)
    done.add(next)
  }
  return out
}

const shapeOf = (s: string) => s.replace(/\d+/g, '#').replace(/\s+/g, ' ').toLowerCase()
const running = /^(?:(?:chapter|unit|part|section|module|lesson|kabanata|yunit)\s+[\divxlc]+\b.*|[ivxlc]+|\D{0,3}\d{1,4}\D{0,3})$/i

export function readBook(pages: TextItem[][]): RawPart[] | null {
  const rows = pages.map((p) => mend(toRows(p)))
  const all = rows.map(toBlocks)
  const flat = all.flat()
  const prose = flat.filter(isProse)
  const total = flat.reduce((n, b) => n + b.chars, 0)
  const listed = flat.reduce((n, b) => n + (marker.test(b.segs[0]!.text) ? b.chars : 0), 0)
  if (prose.reduce((n, b) => n + b.chars, 0) < Math.max(400, total * 0.5) || listed > total * 0.3) return null

  // 1. What the text itself looks like, which everything else is compared with.
  const sizes = new Map<number, number>()
  for (const b of prose) sizes.set(Math.round(b.size * 4) / 4, (sizes.get(Math.round(b.size * 4) / 4) ?? 0) + b.chars)
  const body = [...sizes].sort((a, b) => b[1] - a[1])[0]![0]
  const near = (size: number) => between(body * 0.94, size, body * 1.07)
  const fonts = new Map<string, number>()
  for (const b of prose) if (near(b.size)) for (const s of b.segs) fonts.set(s.font, (fonts.get(s.font) ?? 0) + s.text.length)
  const most = Math.max(...fonts.values())
  const usual = new Set([...fonts].filter(([, n]) => n > most * 0.2).map(([f]) => f))
  const small = new Set(flat.filter((b) => captioned.test(b.segs[0]!.text) && (!near(b.size) || !usual.has(b.font))).map((b) => `${Math.round(b.size)} ${b.font}`))

  // 2. Page headers and footers: the outermost lines, when they repeat or look like one.
  const edges = all.map((blocks, i) => {
    const ys = rows[i]!.flat().filter((s) => s.sum > 0).map((s) => s.y)
    const [high, low] = [Math.max(...ys), Math.min(...ys)]
    return new Set(blocks.filter((b) => b.segs.length === 1 && b.size < body * 1.3 && (b.bottom > high - body * 1.2 || b.bottom < low + body * 1.2)))
  })
  const seen = new Map<string, number>()
  for (const set of edges) for (const s of new Set([...set].map((b) => shapeOf(b.segs[0]!.text)))) seen.set(s, (seen.get(s) ?? 0) + 1)

  /** Styles of short lines, and how often real text follows them. Headings are followed by text, and labels are not. */
  const styles = new Map<string, { led: number; n: number }>()
  const styleOf = (b: Block) => `${Math.round(b.size * 2)} ${b.font}`
  const edgesOf = (list: Block[]) => list.flatMap((b) => b.segs.map((s) => s.x0))
  /** Where columns start on any page. The last line of a chapter can stand alone in one. */
  const everywhere = [...new Set(edgesOf(prose.filter((b) => near(b.size) && usual.has(b.font))).map(Math.round))]
  const work = all.map((blocks, at) => {
    const kept = blocks.filter((b) => !(edges[at]!.has(b) && ((seen.get(shapeOf(b.segs[0]!.text)) ?? 0) >= Math.max(2, pages.length * 0.08) || running.test(b.segs[0]!.text))))
    const main = kept.filter((b) => near(b.size) && usual.has(b.font) && isProse(b) && !captioned.test(b.segs[0]!.text))
    for (const b of main) b.kind = 'text'
    const lefts = edgesOf(main)
    const column = (x: number, list = lefts) => list.some((l) => Math.abs(l - x) < body * 0.35)
    const pictures = kept.some((b) => captioned.test(b.segs[0]!.text))
    // Text goes on until nothing changes, because one line can stand between two others.
    for (const b of kept) {
      if (b.kind === 'text') continue
      const text = wholeText(b)
      if (captioned.test(text) || (small.has(`${Math.round(b.size)} ${b.font}`) && !near(b.size))) b.kind = 'caption'
      else if (marker.test(text) && near(b.size) && letters(text) > 3) b.kind = 'item'
      else if (near(b.size) && usual.has(b.font) && (column(b.x0) || (ended.test(text) && column(b.x0, everywhere)))) {
        const sentence = /\p{Ll}{2,} \p{Ll}{2,}/u.test(text) && (b.segs.length > 1 || ended.test(text) || b.chars > 40)
        // The end of a sentence that a column or picture cut off.
        const tail = ended.test(text) && /\p{Ll}{3}/u.test(text)
        if (sentence || tail) b.kind = 'text'
        else if (!pictures && wordy(text)) b.kind = 'line'
      }
    }
    return kept
  })
  const under = (b: Block, blocks: Block[]) =>
    blocks.filter((o) => o !== b && o.top < b.bottom + b.size * 0.4 && overlap(o, b) > 0).sort((p, q) => q.top - p.top)[0]
  const canHead = (b: Block) => {
    const text = wholeText(b)
    return b.kind === 'other' && b.segs.length < 4 && b.size > body * 0.92 && text.length < 110 && text.split(' ').length < 16 && wordy(text) && !/[.;,]$/.test(text)
  }
  const leads = (b: Block, blocks: Block[]): boolean => {
    const next = under(b, blocks)
    if (!next || b.bottom - next.top > Math.max(b.size, body) * 2.6) return false
    // An indented first line, or a number set out in the margin, moves the text a little. Labels stand anywhere.
    const edge = Math.min(...next.segs.map((s) => s.x0))
    const starts = Math.abs(edge - b.x0) < body * (/^\d/.test(wholeText(b)) ? 3 : 0.6) || Math.abs(next.x0 + next.x1 - b.x0 - b.x1) < body
    if (!starts) return false
    return next.kind === 'text' || next.kind === 'item' || next.kind === 'line' || (canHead(next) && next.size < b.size * 0.92 && leads(next, blocks))
  }
  for (const blocks of work) for (const b of blocks) if (canHead(b)) {
    const style = styles.get(styleOf(b)) ?? { led: 0, n: 0 }
    styles.set(styleOf(b), { led: style.led + Number(leads(b, blocks)), n: style.n + 1 })
  }
  const parts = work.map((blocks) => {
    const heads = blocks.filter((b) => {
      if (!canHead(b)) return false
      const { led, n } = styles.get(styleOf(b))!
      const top = b.size > body * 1.6 && blocks.every((o) => o === b || o.kind === 'other' || o.top < b.top + 1)
      // A photo does not tell one font from another. There, a heading is a short line that starts exactly where its text starts.
      const next = b.font ? undefined : under(b, blocks)
      if (next && leads(b, blocks) && Math.abs(next.segs.at(-1)!.x0 - b.x0) < body * 0.35 && /^[\d\p{Lu}]/u.test(wholeText(b)) && /\p{L} \p{L}/u.test(wholeText(b))) return true
      return top || (leads(b, blocks) && led >= n * 0.4 && (b.size > body * 1.07 || !usual.has(b.font) || !/\p{Ll}/u.test(wholeText(b))))
    })
    for (const b of heads) b.kind = 'head'
    return inOrder(blocks.filter((b) => b.kind !== 'other' && b.kind !== 'caption'))
  })
  return write(parts, body)
}

/** Letters broken at the end of a line close up, unless the file writes the word with its hyphen elsewhere. */
function joiner(parts: Block[][]) {
  const known = new Set<string>()
  for (const s of parts.flat().flatMap((b) => b.segs)) for (const m of s.text.matchAll(/\p{L}+-\p{L}+(?!-?$)/gu)) known.add(m[0].toLowerCase())
  return (a: string, b: string) => {
    if (!a) return b
    const [, start] = a.match(/(\p{L}+)-$/u) ?? []
    const [end] = b.match(/^\p{Ll}+/u) ?? []
    if (!start || !end) return /[\p{L}\p{N}][-–]$/u.test(a) && /^[\p{L}\p{N}]/u.test(b) ? a + b : `${a} ${b}`
    return (known.has(`${start}-${end}`.toLowerCase()) ? a : a.slice(0, -1)) + b
  }
}

/** Pointers to pictures say nothing once the pictures are gone. */
const pointers = /\s*[([](?:see (?:also )?)?(?:figures?|figs?\.?|tables?|boxe?s?|chapters?|sections?|plates?)\s*\d[^)\]]{0,60}[)\]]/gi
const tidy = (s: string) => s.replace(pointers, '').replace(/\s+([,.;:!?)])/g, '$1').replace(/\s+/g, ' ').trim()

function write(parts: Block[][], body: number): RawPart[] {
  const glue = joiner(parts)
  const pages = parts.map((blocks) => {
    const lines: { kind: Kind; text: string; size: number }[] = []
    for (const b of blocks) {
      if (b.kind === 'head') {
        const before = lines.at(-1)
        const text = b.segs.map((s) => s.text).reduce(glue, '')
        // A long heading set on two lines.
        if (before?.kind === 'head' && Math.abs(before.size - b.size) < 0.5 && !/^\d/.test(text)) before.text = glue(before.text, text)
        else lines.push({ kind: 'head', text, size: b.size })
        continue
      }
      const edge = middle(b.segs.map((s) => s.x0))
      b.segs.forEach((s, i) => {
        const last = lines.at(-1)
        const above = b.segs[i - 1]
        const fresh = above
          ? ended.test(above.text) && (s.x0 > edge + body * 0.7 || above.x1 < b.x1 - (b.x1 - b.x0) * 0.2) && b.kind === 'text'
          : !last || last.kind === 'head' || b.kind !== 'text' || last.kind === 'line' || (ended.test(last.text) && !/^\p{Ll}/u.test(s.text))
        if (fresh) lines.push({ kind: b.kind, text: b.kind === 'item' ? s.text.replace(/^[•●▪◦–*-]\s*/, '- ') : s.text, size: b.size })
        else last!.text = glue(last!.text, s.text)
      })
    }
    return lines
  })
  // A sentence that goes on over the page stays whole, on the page where it starts.
  pages.forEach((lines, i) => {
    const last = lines.at(-1)
    const next = pages.slice(i + 1).find((p) => p.length)
    const first = next?.[0]
    if (!last || !first || last.kind !== 'text' || first.kind !== 'text' || ended.test(last.text)) return
    const [rest = ''] = first.text.match(/^.*?[.!?]["”’)\]]?(?=\s+["“(]?\p{Lu}|$)/u) ?? []
    last.text = glue(last.text, rest || first.text)
    first.text = rest ? first.text.slice(rest.length).trim() : ''
    if (!first.text) next!.shift()
  })
  return pages.map((lines) => {
    const title = lines[0]?.kind === 'head' ? tidy(lines.shift()!.text) : ''
    return { title, text: lines.map((l) => (l.kind === 'head' ? '# ' : '') + tidy(l.text)).filter((l) => /[\p{L}\p{N}]/u.test(l)).join('\n') }
  })
}
