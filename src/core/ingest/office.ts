import { DOMParser } from '@xmldom/xmldom'
import JSZip from 'jszip'
import mammoth from 'mammoth'
import { splitSections } from './sections'
import { readSlides, type Box } from './slides'
import { ReadError, type Reading } from './types'

async function unzip(data: ArrayBuffer) {
  try {
    return await JSZip.loadAsync(data)
  } catch {
    const old = new Uint8Array(data.slice(0, 4)).join() === '208,207,17,224'
    throw new ReadError(old ? 'This file is password protected or in an older format. Save an unprotected copy, then add it again.' : 'This file is damaged and could not be opened.')
  }
}

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const plain = (html: string) =>
  html
    .replace(/<br\s*\/?>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x?)?(\w+);/g, (all, hash: string | undefined, code: string) =>
      hash ? String.fromCodePoint(parseInt(code, hash === '#x' ? 16 : 10)) : (entities[code] ?? all))
    .replace(/[^\S\n]+/g, ' ')
    .trim()

export async function readDocx(data: ArrayBuffer): Promise<Reading> {
  await unzip(data)
  const options = { convertImage: mammoth.images.imgElement(() => Promise.resolve({ src: '' })) }
  // The Node build takes a buffer, the browser build an ArrayBuffer.
  const input = typeof process !== 'undefined' && process.versions?.node ? { buffer: Buffer.from(data) } : { arrayBuffer: data }
  const { value } = await mammoth.convertToHtml(input as { arrayBuffer: ArrayBuffer }, options)
  const blocks: { heading: boolean; text: string }[] = []
  for (const [, tag, html] of value.replace(/<\/t[dh]>\s*<t[dh][^>]*>/g, ' | ').matchAll(/<(h[1-6]|p|li|tr)[^>]*>([\s\S]*?)<\/\1>/g)) {
    const text = plain(html!)
    // Many people make a heading by pressing Bold.
    const bold = tag === 'p' && /^\s*(?:<strong>[\s\S]*?<\/strong>\s*)+$/.test(html!) && text.length < 90 && !/[.!?;,]$/.test(text) && !text.includes(' | ')
    if (text) blocks.push({ heading: tag!.startsWith('h') || bold, text: tag === 'li' ? `- ${text}` : text })
  }
  return { unit: 'section', parts: splitSections(blocks) }
}

type Rels = Map<string, { type: string; target: string }>
const parse = (xml: string) => new DOMParser().parseFromString(xml, 'text/xml')
const all = (node: { getElementsByTagName(name: string): ArrayLike<Element> }, name: string) => Array.from(node.getElementsByTagName(name))

function resolve(from: string, target: string) {
  if (target.startsWith('/')) return target.slice(1)
  const path = from.split('/').slice(0, -1)
  for (const step of target.split('/')) {
    if (step === '..') path.pop()
    else if (step !== '.') path.push(step)
  }
  return path.join('/')
}

async function relsOf(zip: JSZip, path: string): Promise<Rels> {
  const xml = await zip.file(path.replace(/([^/]+)$/, '_rels/$1.rels'))?.async('string')
  const rels: Rels = new Map()
  if (xml)
    for (const r of all(parse(xml) as never, 'Relationship'))
      rels.set(r.getAttribute('Id') ?? '', { type: (r.getAttribute('Type') ?? '').split('/').pop()!, target: resolve(path, r.getAttribute('Target') ?? '') })
  return rels
}

/** Slides in the order they are shown, which can differ from their file names. Hidden slides are skipped. */
async function slidePaths(zip: JSZip) {
  const xml = await zip.file('ppt/presentation.xml')?.async('string')
  if (!xml) throw new ReadError('This file does not contain any slides.')
  const rels = await relsOf(zip, 'ppt/presentation.xml')
  const paths: string[] = []
  for (const s of all(parse(xml) as never, 'p:sldId')) {
    const path = rels.get(s.getAttribute('r:id') ?? '')?.target
    const slide = path && (await zip.file(path)?.async('string'))
    if (slide && !/<p:sld\b[^>]*\bshow="0"/.test(slide)) paths.push(path)
  }
  return paths
}

const paragraphs = (shape: Element) =>
  all(shape as never, 'a:p')
    .map((p) => all(p as never, '*').map((t) => (t.tagName === 'a:t' ? (t.textContent ?? '') : t.tagName === 'a:br' ? ' ' : '')).join('').replace(/\s+/g, ' ').trim())
    .filter(Boolean)

const placeholder = (shape: Element) => all(shape as never, 'p:ph')[0]?.getAttribute('type') ?? ''

const num = (e: Element | undefined, name: string) => Number(e?.getAttribute(name) ?? 0) / 12700
const inside = (node: Element, name: string) => Array.from(node.childNodes as unknown as ArrayLike<Element>).find((c) => c.tagName === name)
type Place = { x: number; y: number; w: number; h: number }

function placeOf(shape: Element): Place | undefined {
  const holder = inside(shape, 'p:spPr') ?? inside(shape, 'p:grpSpPr')
  const frame = (holder && inside(holder, 'a:xfrm')) ?? inside(shape, 'p:xfrm')
  const [off, ext] = frame ? [inside(frame, 'a:off'), inside(frame, 'a:ext')] : []
  return off && ext ? { x: num(off, 'x'), y: num(off, 'y'), w: num(ext, 'cx'), h: num(ext, 'cy') } : undefined
}

const holderOf = (shape: Element) => {
  const ph = all(shape as never, 'p:ph')[0]
  return ph && { type: ph.getAttribute('type') ?? 'body', idx: ph.getAttribute('idx') ?? '' }
}

/** What each paragraph of a shape says, how deep it is set, and how big its letters are. */
function linesOf(shape: Element) {
  let size = 0
  const lines = all(shape as never, 'a:p').flatMap((p) => {
    const text = paragraphs({ getElementsByTagName: (name: string) => (name === 'a:p' ? [p] : []) } as never)[0]
    if (!text) return []
    for (const r of all(p as never, 'a:rPr')) size = Math.max(size, Number(r.getAttribute('sz') ?? 0) / 100)
    const look = inside(p, 'a:pPr')
    // Bullets that were typed by hand count as well.
    const typed = /^(?:[•●▪◦➢➤►✓✔❖■»-]|\*)\s+/u
    const bullet = typed.test(text) || (!!look && (!!inside(look, 'a:buChar') || !!inside(look, 'a:buAutoNum')))
    return [{ text: text.replace(typed, ''), level: Number(look?.getAttribute('lvl') ?? 0), bullet }]
  })
  return { lines, size }
}

/** Every box of words on a slide, also those inside groups, where it stands on the slide. */
function boxesOf(tree: Element, height: number, layout: Map<string, Place>, move = (p: Place) => p): Box[] {
  return Array.from(tree.childNodes as unknown as ArrayLike<Element>).flatMap((shape): Box[] => {
    if (shape.tagName === 'p:grpSp') {
      const own = placeOf(shape)
      const frame = inside(inside(shape, 'p:grpSpPr') ?? shape, 'a:xfrm')
      const [from, was] = frame ? [inside(frame, 'a:chOff'), inside(frame, 'a:chExt')] : []
      const [sx, sy] = own && was ? [own.w / (num(was, 'cx') || 1), own.h / (num(was, 'cy') || 1)] : [1, 1]
      return boxesOf(shape, height, layout, own && from ? (p) => move({ x: own.x + (p.x - num(from, 'x')) * sx, y: own.y + (p.y - num(from, 'y')) * sy, w: p.w * sx, h: p.h * sy }) : move)
    }
    const holder = holderOf(shape)
    if (shape.tagName !== 'p:sp' || ['sldNum', 'ftr', 'dt', 'hdr'].includes(holder?.type ?? '')) return []
    const { lines, size } = linesOf(shape)
    if (!lines.length) return []
    const title = holder?.type === 'title' || holder?.type === 'ctrTitle'
    const place = move(placeOf(shape) ?? layout.get(`${holder?.idx} ${holder?.type}`) ?? layout.get(holder?.type ?? '') ?? { x: 40, y: title ? 20 : 120, w: 640, h: title ? 80 : 300 })
    const letters = size || (title ? 40 : holder ? 26 : 18)
    // A box is often drawn much taller than its words.
    const tall = Math.min(place.h, Math.max(letters * 1.3, lines.length * letters * 1.4))
    return [{ x0: place.x, x1: place.x + place.w, top: height - place.y, bottom: height - place.y - tall, size: letters, role: title ? 'title' : holder ? 'body' : 'free', lines }]
  })
}

/** The words of a SmartArt drawing, which are kept outside the slide. Points under a point are set deeper. */
function drawingLines(xml: string): Box['lines'] {
  const doc = parse(xml) as never
  const said = new Map(all(doc, 'dgm:pt').filter((p) => !['pres', 'parTrans', 'sibTrans'].includes(p.getAttribute('type') ?? '')).map((p) => [p.getAttribute('modelId') ?? '', paragraphs(p).join(' ')]))
  const under = new Map<string, { id: string; at: number }[]>()
  const below = new Set<string>()
  for (const c of all(doc, 'dgm:cxn')) {
    const [from, to] = [c.getAttribute('srcId') ?? '', c.getAttribute('destId') ?? '']
    if (c.getAttribute('type') || !said.has(from) || !said.has(to)) continue
    under.set(from, [...(under.get(from) ?? []), { id: to, at: Number(c.getAttribute('srcOrd') ?? 0) }])
    below.add(to)
  }
  const lines: Box['lines'] = []
  const visit = (id: string, level: number) => {
    const text = said.get(id)
    said.delete(id)
    if (text) lines.push({ text, level, bullet: true })
    for (const next of (under.get(id) ?? []).sort((a, b) => a.at - b.at)) if (said.has(next.id)) visit(next.id, text ? level + 1 : level)
  }
  for (const id of [...said.keys()]) if (!below.has(id)) visit(id, 0)
  return lines
}

export async function readPptx(data: ArrayBuffer): Promise<Reading> {
  const zip = await unzip(data)
  const size = all(parse((await zip.file('ppt/presentation.xml')?.async('string')) ?? '<x/>') as never, 'p:sldSz')[0]
  const height = num(size, 'cy') || 540
  const layouts = new Map<string, Map<string, Place>>()
  const slides: Box[][] = []
  const extra: string[][] = []
  for (const path of await slidePaths(zip)) {
    const doc = parse(await zip.file(path)!.async('string'))
    const rels = [...(await relsOf(zip, path)).values()]
    const from = rels.find((r) => r.type === 'slideLayout')?.target ?? ''
    if (!layouts.has(from)) {
      const places = new Map<string, Place>()
      const xml = await zip.file(from)?.async('string')
      if (xml)
        for (const shape of all(parse(xml) as never, 'p:sp')) {
          const [holder, place] = [holderOf(shape), placeOf(shape)]
          if (holder && place) for (const key of [`${holder.idx} ${holder.type}`, holder.type]) if (!places.has(key)) places.set(key, place)
        }
      layouts.set(from, places)
    }
    const tree = all(doc as never, 'p:spTree')[0]
    const boxes = tree ? boxesOf(tree, height, layouts.get(from)!) : []
    for (const { target } of rels.filter((r) => r.type === 'diagramData')) {
      const lines = drawingLines((await zip.file(target)?.async('string')) ?? '<x/>')
      if (lines.length) boxes.push({ x0: 40, x1: 680, top: height * 0.7, bottom: height * 0.1, size: 18, role: 'body', lines })
    }
    slides.push(boxes)
    const more = all(doc as never, 'a:tr').map((row) => all(row as never, 'a:tc').map((c) => paragraphs(c).join(' ')).join(' | '))
    const notes = rels.find((r) => r.type === 'notesSlide')?.target
    const notesXml = notes && (await zip.file(notes)?.async('string'))
    if (notesXml)
      for (const shape of all(parse(notesXml) as never, 'p:sp')) if (placeholder(shape) === 'body') more.push(...paragraphs(shape))
    extra.push(more)
  }
  return { unit: 'slide', parts: readSlides(slides, height).map((p, i) => ({ title: p.title, text: [p.text, ...extra[i]!].filter(Boolean).join('\n') })) }
}

const imageTypes: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' }

/** The pictures placed on one slide, read only when that slide is opened. */
export async function slidePictures(data: ArrayBuffer, n: number): Promise<Blob[]> {
  const zip = await unzip(data)
  const path = (await slidePaths(zip))[n - 1]
  if (!path) return []
  const out: Blob[] = []
  for (const { type, target } of (await relsOf(zip, path)).values()) {
    const mime = imageTypes[target.split('.').pop()!.toLowerCase()]
    const bytes = type === 'image' && mime ? await zip.file(target)?.async('uint8array') : undefined
    if (bytes) out.push(new Blob([bytes as BlobPart], { type: mime }))
  }
  return out
}
