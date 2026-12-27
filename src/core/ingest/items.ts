import type { TextItem } from './pdfText'

type Raw = { str: string; transform: number[]; width: number; hasEOL: boolean; fontName: string } | { type: string }
type View = { width: number; height: number; transform: number[] }

/** Marks that layout programs leave on a page for the printer. */
const slug = /\bfinal pdf to printer\b|\S\.(?:indd|qxd|qxp|pmd)\b|^(?:confirming|rev\.? confirming|first) pages$|^\d{1,2}\/\d{1,2}\/\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?$/i
const ligatures: Record<string, string> = { ﬀ: 'ff', ﬁ: 'fi', ﬂ: 'fl', ﬃ: 'ffi', ﬄ: 'ffl', ﬅ: 'st', ﬆ: 'st' }

/** Places the text of a page as it is seen: turned the right way up, and without anything outside the page, on its side, or meant for the printer. */
export function toItems(raw: readonly Raw[], view: View): TextItem[] {
  const [a, b, c, d, e, f] = view.transform as [number, number, number, number, number, number]
  const items: TextItem[] = []
  const slugs = new Set<number>()
  for (const one of raw) {
    if (!('str' in one)) continue
    const { str, transform, width, hasEOL, fontName } = one
    const [p, q, r, s, tx, ty] = transform as [number, number, number, number, number, number]
    const x = a * tx + c * ty + e
    const y = view.height - (b * tx + d * ty + f)
    const sideways = Math.abs(b * p + d * q) > Math.abs(a * p + c * q) * 0.2
    const outside = x < -2 || y < -2 || x > view.width + 2 || y > view.height + 2
    if (str.trim() && (sideways || outside)) continue
    if (slug.test(str.trim())) {
      slugs.add(Math.round(y))
      continue
    }
    items.push({ str: str.replace(/[ﬀ-ﬆ]/g, (l) => ligatures[l] ?? l), size: Math.hypot(r, s), x, y, width, eol: hasEOL, font: fontName })
  }
  // What stands beside a printer's mark in the same small letters belongs to it, such as the page number after a file name.
  return slugs.size ? items.filter((i) => !(slugs.has(Math.round(i.y)) && i.str.trim().length < 24 && i.size < 9.5 && (i.y < view.height * 0.07 || i.y > view.height * 0.93))) : items
}
