import type { Page } from 'tesseract.js'
import { marker, readBook, wordy } from './book'
import type { TextItem } from './pdfText'

type Seen = Pick<Page, 'blocks' | 'confidence' | 'text'>
const odd = /^(?:[©¢«»*+•·e]|[-–])\s+(?=\p{Lu})/u

function middle(list: number[]) {
  const sorted = [...list].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)] ?? 0
}

/** Reads a photographed page by its layout, as a printed page would be. Empty when it is not mostly paragraphs. */
function asPage({ blocks }: Seen): string {
  const lines = blocks!.flatMap((b) => b.paragraphs).flatMap((p) => p.lines).filter((l) => l.confidence > 45 && l.words?.length)
  const height = (l: (typeof lines)[number]) => (l.rowAttributes?.rowHeight || l.bbox.y1 - l.bbox.y0) * 0.85
  const usual = middle(lines.flatMap((l) => Array<number>(Math.ceil(l.text.length / 10)).fill(height(l))))
  const items = lines.flatMap((l) => {
    // Heights are measured from the picture, so letters of one size never come out quite the same.
    const size = Math.abs(height(l) - usual) < usual * 0.14 ? usual : height(l)
    const y = -(l.baseline.y0 + l.baseline.y1) / 2
    return l.words.filter((w) => w.confidence > 30).map((w): TextItem => ({ str: w.text, size, x: w.bbox.x0, y, width: w.bbox.x1 - w.bbox.x0, eol: false, font: '' }))
  })
  const part = readBook([items])?.[0]
  return part ? [part.title && `# ${part.title}`, ...part.text.split('\n')].filter(Boolean).join('\n\n') : ''
}

/** Turns what was recognised in a photo or scan into headings ("# "), points ("- ") and paragraphs, without the labels of drawings. */
export function fromScan(seen: Seen): string {
  // Below this it is mostly guessing at drawings and smudges.
  if (seen.confidence < 40) return ''
  if (!seen.blocks) return seen.text.trim()
  const page = asPage(seen)
  if (page) return page
  const paragraphs = seen.blocks.flatMap((b) => b.paragraphs).map((p) => p.lines.filter((l) => l.confidence > 45 && /[\p{L}\p{N}]/u.test(l.text))).filter((lines) => lines.length)
  const tall = (l: { rowAttributes?: { rowHeight: number }; bbox: { y0: number; y1: number } }) => l.rowAttributes?.rowHeight || l.bbox.y1 - l.bbox.y0
  const usual = middle(paragraphs.flat().flatMap((l) => Array<number>(Math.ceil(l.text.length / 10)).fill(tall(l))))
  const long = paragraphs.filter((lines) => lines.length > 1 && lines.reduce((n, l) => n + l.text.length, 0) > 80).length
  const out: string[] = []
  for (const lines of paragraphs) {
    const text = lines.map((l) => l.text.trim())
    const all = text.join(' ')
    const size = middle(lines.map(tall))
    if (!wordy(all)) continue
    if (lines.length < 3 && size > usual * 1.25 && all.length < 90 && !/[.,;]$/.test(all)) out.push(`# ${all}`)
    else if (long > 0 && lines.length === 1 && all.split(/\s+/).length < 4 && !marker.test(all) && !odd.test(all) && !/[.:]$/.test(all)) continue
    else if (text.some((t) => odd.test(t) || marker.test(t))) out.push(text.map((t) => (odd.test(t) ? t.replace(odd, '- ') : t)).join('\n'))
    else out.push(text.join('\n'))
  }
  return out.join('\n\n')
}
