import { DOMParser } from '@xmldom/xmldom'
import JSZip from 'jszip'
import mammoth from 'mammoth'
import { splitSections } from './sections'
import { ReadError, type RawPart, type Reading } from './types'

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
    if (text) blocks.push({ heading: tag!.startsWith('h'), text })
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
    .map((p) => all(p as never, 'a:t').map((t) => t.textContent ?? '').join('').replace(/\s+/g, ' ').trim())
    .filter(Boolean)

const placeholder = (shape: Element) => all(shape as never, 'p:ph')[0]?.getAttribute('type') ?? ''

export async function readPptx(data: ArrayBuffer): Promise<Reading> {
  const zip = await unzip(data)
  const parts: RawPart[] = []
  for (const path of await slidePaths(zip)) {
    const doc = parse(await zip.file(path)!.async('string'))
    let title = ''
    const lines: string[] = []
    for (const shape of all(doc as never, 'p:sp')) {
      const type = placeholder(shape)
      if (['sldNum', 'ftr', 'dt'].includes(type)) continue
      const text = paragraphs(shape)
      if (!title && ['title', 'ctrTitle'].includes(type)) title = text.join(' ')
      else lines.push(...text)
    }
    for (const row of all(doc as never, 'a:tr'))
      lines.push(all(row as never, 'a:tc').map((c) => paragraphs(c).join(' ')).join(' | '))
    const notes = [...(await relsOf(zip, path)).values()].find((r) => r.type === 'notesSlide')?.target
    const notesXml = notes && (await zip.file(notes)?.async('string'))
    if (notesXml)
      for (const shape of all(parse(notesXml) as never, 'p:sp')) if (placeholder(shape) === 'body') lines.push(...paragraphs(shape))
    if (!title && lines[0] && lines[0].length < 70) title = lines.shift()!
    parts.push({ title, text: lines.join('\n') })
  }
  return { unit: 'slide', parts }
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
