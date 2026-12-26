import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, rgb, type PDFFont, type PDFImage } from 'pdf-lib'
import { layOut, papers, SHADOW, type Face, type Look, type Mark, type Measure, type Subject } from './layout'

export type FontName = 'nunito-600' | 'nunito-800' | 'nunito-more' | 'grandstander-700' | 'barlow-400' | 'barlow-700' | 'lobster-400' | 'sans'
/** Pictures as PNG. Without them, clay becomes plain boxes and the otter is left out. */
export type Artist = {
  clay: (w: number, h: number, r: number, color: string) => Promise<Uint8Array>
  art: (name: 'otter' | 'cheer' | 'subject', subject: number) => Promise<Uint8Array | null>
}

const faces: Record<Look['design'], Record<Face, FontName>> = {
  otter: { body: 'nunito-600', bold: 'nunito-800', title: 'grandstander-700' },
  simple: { body: 'barlow-400', bold: 'barlow-700', title: 'lobster-400' },
}
const paint = (hex: string) => rgb(...([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]))
const rounded = (w: number, h: number, r: number) => {
  const c = Math.min(r, w / 2, h / 2)
  return `M${c},0H${w - c}A${c},${c} 0 0 1 ${w},${c}V${h - c}A${c},${c} 0 0 1 ${w - c},${h}H${c}A${c},${c} 0 0 1 0,${h - c}V${c}A${c},${c} 0 0 1 ${c},0Z`
}

/** Makes the printable file. */
export async function makePdf(subjects: Subject[], look: Look, loadFont: (name: FontName) => Promise<ArrayBuffer | Uint8Array>, artist?: Artist): Promise<{ bytes: Uint8Array; pages: number }> {
  const pdf = await PDFDocument.create()
  pdf.registerFontkit(fontkit)
  pdf.setTitle(`${subjects.map((s) => s.name).join(', ')} reviewer`)
  pdf.setCreator('Claynotes')

  // Letters a font does not have, such as Greek or arrows, come from the next one that does.
  const names = [...Object.values(faces[look.design]), 'nunito-more', 'sans'] as FontName[]
  const loaded = new Map<FontName, { font: PDFFont; has: Set<number> }>()
  await Promise.all(
    names.map(async (name) => {
      const font = await pdf.embedFont(await loadFont(name), { subset: true })
      loaded.set(name, { font, has: new Set(font.getCharacterSet()) })
    }),
  )
  const split = (text: string, face: Face) => {
    const order = [faces[look.design][face], 'nunito-more', 'sans'] as FontName[]
    const runs: { text: string; font: PDFFont }[] = []
    for (const c of text.normalize('NFC')) {
      const found = order.map((n) => loaded.get(n)!).find((f) => f.has.has(c.codePointAt(0)!))
      const [font, shown] = found ? [found.font, c] : [loaded.get('sans')!.font, /\s/.test(c) ? ' ' : '']
      const last = runs.at(-1)
      if (last?.font === font) last.text += shown
      else if (shown) runs.push({ text: shown, font })
    }
    return runs
  }
  const widths = new Map<string, number>()
  const measure: Measure = (text, face, size) => {
    const key = `${face} ${text}`
    let w = widths.get(key)
    if (w === undefined) widths.set(key, (w = split(text, face).reduce((n, r) => n + r.font.widthOfTextAtSize(r.text, 1000), 0) / 1000))
    return w * size
  }

  const images = new Map<string, Promise<PDFImage | null>>()
  const image = (key: string, make: () => Promise<Uint8Array | null>) => {
    if (!images.has(key)) images.set(key, make().then((png) => (png ? pdf.embedPng(png) : null)))
    return images.get(key)!
  }

  const [width, height] = papers[look.paper]
  let count = 0
  for (const [n, subject] of subjects.entries()) {
    // Laid out one subject at a time, so that each page knows whose picture it shows.
    for (const marks of layOut([subject], look, measure, count)) {
      count++
      const page = pdf.addPage([width, height])
      const box = (m: Extract<Mark, { r: number }>) => page.drawSvgPath(rounded(m.w, m.h, m.r), { x: m.x, y: height - m.y, color: paint(m.color) })
      for (const m of marks) {
        if (m.kind === 'text') {
          let x = m.x
          const runs = split(m.text, m.face)
          for (const [i, run] of runs.entries()) {
            page.drawText(run.text, { x, y: height - m.y, size: m.size, font: run.font, color: paint(m.color) })
            // Shaping text is the slow part of a page, so the last run is not measured for nothing.
            if (i < runs.length - 1) x += run.font.widthOfTextAtSize(run.text, m.size)
          }
        } else if (m.kind === 'line') page.drawRectangle({ x: m.x, y: height - m.y - m.h, width: m.w, height: m.h, color: paint(m.color) })
        else if (m.kind === 'box') box(m)
        else if (m.kind === 'clay') {
          // The picture is larger than the shape, to leave room for its shadow.
          const picture = artist && (await image(`clay ${m.w} ${m.h} ${m.r} ${m.color}`, () => artist.clay(m.w, m.h, m.r, m.color)))
          if (picture) page.drawImage(picture, { x: m.x - SHADOW, y: height - m.y - m.h - SHADOW, width: m.w + SHADOW * 2, height: m.h + SHADOW * 2 })
          else box(m)
        } else {
          const picture = artist && (await image(m.name === 'subject' ? `subject ${n}` : m.name, () => artist.art(m.name, n)))
          if (!picture) continue
          const scale = Math.min(m.w / picture.width, m.h / picture.height)
          const [w, h] = [picture.width * scale, picture.height * scale]
          page.drawImage(picture, { x: m.x + (m.w - w) / 2, y: height - m.y - m.h + (m.name === 'subject' ? (m.h - h) / 2 : 0), width: w, height: h })
        }
      }
    }
  }
  return { bytes: await pdf.save(), pages: count }
}
