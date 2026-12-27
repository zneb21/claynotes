import JSZip from 'jszip'
import { samplePassages } from '../src/lab/passages'

/** Files built from text written for this project, so no real study material is ever committed. */
export const [biology, economics, computing] = samplePassages as [string, string, string]

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const rels = (items: [string, string, string][]) =>
  `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items.map(([id, type, target]) => `<Relationship Id="${id}" Type="${rel}/${type}" Target="${target}"/>`).join('')}</Relationships>`

export async function pptx(slides: { title: string; lines: string[]; notes?: string; hidden?: boolean }[]) {
  const zip = new JSZip()
  const main = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="' + rel + '"'
  const shape = (type: string, lines: string[]) => `<p:sp><p:nvSpPr><p:nvPr><p:ph type="${type}"/></p:nvPr></p:nvSpPr><p:txBody>${lines.map((l) => `<a:p><a:r><a:t>${xml(l)}</a:t></a:r></a:p>`).join('')}</p:txBody></p:sp>`
  // Files are numbered backwards to prove that slide order comes from the presentation.
  const file = (i: number) => `slide${slides.length - i}.xml`
  zip.file('ppt/presentation.xml', `<p:presentation ${main}><p:sldIdLst>${slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="r${i}"/>`).join('')}</p:sldIdLst></p:presentation>`)
  zip.file('ppt/_rels/presentation.xml.rels', rels(slides.map((_, i) => [`r${i}`, 'slide', `slides/${file(i)}`])))
  slides.forEach((s, i) => {
    zip.file(`ppt/slides/${file(i)}`, `<p:sld ${main}${s.hidden ? ' show="0"' : ''}><p:cSld><p:spTree>${shape('title', [s.title])}${shape('body', s.lines)}${shape('sldNum', [String(i + 1)])}</p:spTree></p:cSld></p:sld>`)
    if (s.notes) {
      zip.file(`ppt/slides/_rels/${file(i)}.rels`, rels([['n', 'notesSlide', `../notesSlides/n${i}.xml`]]))
      zip.file(`ppt/notesSlides/n${i}.xml`, `<p:notes ${main}><p:cSld><p:spTree>${shape('body', [s.notes])}</p:spTree></p:cSld></p:notes>`)
    }
  })
  return zip.generateAsync({ type: 'nodebuffer' })
}

type Drawn = { x: number; y: number; w?: number; size?: number; lines: (string | { text: string; level: number })[] }
/** Slides made the way many people make them: boxes drawn anywhere, with no title set and no layout. Places are in points on a page of 720 by 540. */
export async function drawnPptx(slides: { boxes: Drawn[]; smart?: string[][]; picture?: Uint8Array }[]) {
  const zip = new JSZip()
  const main = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="' + rel + '"'
  const u = (n: number) => Math.round(n * 12700)
  zip.file('ppt/presentation.xml', `<p:presentation ${main}><p:sldIdLst>${slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="r${i}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${u(720)}" cy="${u(540)}"/></p:presentation>`)
  zip.file('ppt/_rels/presentation.xml.rels', rels(slides.map((_, i) => [`r${i}`, 'slide', `slides/slide${i + 1}.xml`])))
  slides.forEach((s, i) => {
    const shapes = s.boxes.map((b) => {
      const lines = b.lines.map((l) => (typeof l === 'string' ? { text: l, level: 0 } : l))
      return `<p:sp><p:nvSpPr><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${u(b.x)}" y="${u(b.y)}"/><a:ext cx="${u(b.w ?? 200)}" cy="${u(60)}"/></a:xfrm></p:spPr><p:txBody>${lines.map((l) => `<a:p>${l.level ? `<a:pPr lvl="${l.level}"/>` : ''}<a:r><a:rPr sz="${(b.size ?? 18) * 100}"/><a:t>${xml(l.text)}</a:t></a:r></a:p>`).join('')}</p:txBody></p:sp>`
    })
    zip.file(`ppt/slides/slide${i + 1}.xml`, `<p:sld ${main}><p:cSld><p:spTree>${shapes.join('')}</p:spTree></p:cSld></p:sld>`)
    const links: [string, string, string][] = []
    if (s.smart) {
      links.push(['d', 'diagramData', '../diagrams/data1.xml'])
      const points = s.smart.flatMap(([head, ...rest], n) => [{ id: `${n}`, text: head!, from: 'root' }, ...rest.map((text, m) => ({ id: `${n}.${m}`, text, from: `${n}` }))])
      zip.file('ppt/diagrams/data1.xml', `<dgm:dataModel xmlns:dgm="d" xmlns:a="a"><dgm:ptLst><dgm:pt modelId="root" type="doc"/>${points.map((p) => `<dgm:pt modelId="${p.id}"><dgm:t><a:p><a:r><a:t>${xml(p.text)}</a:t></a:r></a:p></dgm:t></dgm:pt>`).join('')}</dgm:ptLst><dgm:cxnLst>${points.map((p, n) => `<dgm:cxn srcId="${p.from}" destId="${p.id}" srcOrd="${n}"/>`).join('')}</dgm:cxnLst></dgm:dataModel>`)
    }
    if (s.picture) {
      links.push(['p', 'image', '../media/image1.png'])
      zip.file('ppt/media/image1.png', s.picture)
    }
    if (links.length) zip.file(`ppt/slides/_rels/slide${i + 1}.xml.rels`, rels(links))
  })
  return zip.generateAsync({ type: 'nodebuffer' })
}

export async function docx(blocks: { style?: string; text: string }[]) {
  const zip = new JSZip()
  zip.file('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
  zip.file('_rels/.rels', rels([['d', 'officeDocument', 'word/document.xml']]))
  zip.file('word/document.xml', `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${blocks.map((b) => `<w:p>${b.style ? `<w:pPr><w:pStyle w:val="${b.style}"/></w:pPr>` : ''}<w:r><w:t xml:space="preserve">${xml(b.text)}</w:t></w:r></w:p>`).join('')}</w:body></w:document>`)
  zip.file('word/styles.xml', `<?xml version="1.0"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${[1, 2].map((n) => `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/></w:style>`).join('')}</w:styles>`)
  zip.file('word/_rels/document.xml.rels', rels([['s', 'styles', 'styles.xml']]))
  return zip.generateAsync({ type: 'nodebuffer' })
}

/** A small valid PDF with one title and wrapped body text on each page. */
export function pdf(pages: { title: string; text: string }[]) {
  const safe = (s: string) => s.replace(/[\\()]/g, '\\$&')
  const objects: string[] = []
  const add = (body: string) => objects.push(body)
  add('<< /Type /Catalog /Pages 2 0 R >>')
  add(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] >>`)
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  pages.forEach((p, i) => {
    const lines = p.text.match(/.{1,80}(?:\s|$)/g) ?? []
    const stream = `BT /F1 24 Tf 60 720 Td (${safe(p.title)}) Tj /F1 12 Tf 0 -40 Td ${lines.map((l) => `(${safe(l.trim())}) Tj 0 -16 Td`).join(' ')} ET BT /F1 9 Tf 60 40 Td (Sample lecture, page ${i + 1}) Tj ET`
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`)
    add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`)
  })
  return assemble(objects)
}

/** A PDF whose only page is a picture, like a scanner makes. */
export const scannedPdf = (jpeg: Buffer, width: number, height: number) =>
  assemble([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 612] /Resources << /XObject << /I 5 0 R >> >> /Contents 4 0 R >>',
    '<< /Length 26 >>\nstream\n612 0 0 612 0 0 cm /I Do  \nendstream',
    `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n${jpeg.toString('latin1')}\nendstream`,
  ])

function assemble(objects: string[]) {
  let out = '%PDF-1.4\n'
  const offsets = objects.map((body, i) => {
    const at = out.length
    out += `${i + 1} 0 obj\n${body}\nendobj\n`
    return at
  })
  const start = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`
  return Buffer.from(out, 'latin1')
}
