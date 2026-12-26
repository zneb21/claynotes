import { fileTitle, fromCards, fromFile, isOutline, type Length } from '../../core/print/content'
import { pageColors } from '../../core/print/colors'
import type { Look, Subject } from '../../core/print/layout'
import type { FontName } from '../../core/print/pdf'
import type { PrintJob, Reply, Told, Wish } from '../../core/print/pdf.worker'
import type { Card, Category, Doc, Part } from '../../data/db'
import { getOriginal, listParts } from '../../data/documents'
import { listCards, listNotes } from '../../data/study'
import { toHex } from '../../ui/palette'
import { artist } from './draw'

/** What goes in: some files, and the cards of a subject that belong to no file. */
export type Choice = { subject: Category | null; files: Doc[]; cards: boolean }

const fonts = new Map<FontName, Promise<ArrayBuffer>>()
function loadFont(name: FontName) {
  if (!fonts.has(name)) {
    const path = name === 'sans' ? 'pdf/standard_fonts/LiberationSans-Regular.ttf' : `print/${name}.ttf`
    const font = fetch(import.meta.env.BASE_URL + path).then((r) => {
      if (!r.ok) throw new Error('A font did not load')
      return r.arrayBuffer()
    })
    font.catch(() => fonts.delete(name))
    fonts.set(name, font)
  }
  return fonts.get(name)!
}

const read = new Map<string, Promise<Pick<Part, 'title' | 'text'>[]>>()
/** A PDF that is already in short points is read again for its bullets, which tell a term from what is said about it. */
async function textOf(file: Doc) {
  const parts = await listParts(file.id)
  if (file.kind !== 'pdf' || !isOutline(parts)) return parts
  if (!read.has(file.id))
    read.set(
      file.id,
      (async () => {
        try {
          const original = await getOriginal(file.id)
          if (!original) return parts
          const { readOutline } = await import('../../core/ingest/pdf')
          const fresh = await readOutline(original.blob)
          // Scanned pages have no text of their own, so the text already read from their picture is kept.
          return parts.some((p) => p.text && !fresh[p.n - 1]?.text) ? parts : fresh
        } catch {
          return parts
        }
      })(),
    )
  return read.get(file.id)!
}

const byAge = <T extends { createdAt: number }>(list: T[]) => [...list].sort((a, b) => a.createdAt - b.createdAt)

/** Sets the pages in the background, so the screen never freezes. The worker asks for the fonts and pictures it needs. */
function build(job: PrintJob, looks: Pick<Category, 'picture' | 'photo'>[], signal: AbortSignal) {
  const worker = new Worker(new URL('../../core/print/pdf.worker.ts', import.meta.url), { type: 'module' })
  const pictures = artist(looks)
  const give = (wish: Wish) => ('font' in wish ? loadFont(wish.font) : 'clay' in wish ? pictures.clay(...wish.clay) : pictures.art(...wish.art))
  return new Promise<{ bytes: Uint8Array<ArrayBuffer>; pages: number }>((resolve, reject) => {
    // Choices that changed again make this one useless, so it stops at once.
    signal.addEventListener('abort', () => reject(new Error('Not needed any more')))
    worker.onerror = (e) => reject(new Error(e.message || 'The printer stopped'))
    worker.onmessage = async ({ data }: MessageEvent<Told>) => {
      if ('done' in data) return resolve(data.done)
      if ('error' in data) return reject(new Error(data.error))
      let reply: Reply
      try {
        reply = { answer: data.ask, data: await give(data.wish) }
      } catch (e) {
        reply = { answer: data.ask, error: e instanceof Error ? e.message : String(e) }
      }
      worker.postMessage(reply)
    }
    worker.postMessage(job)
  }).finally(() => worker.terminate())
}

/** Builds the PDF on this device. Null when what was chosen has nothing to print. */
export async function makeReviewer(choices: Choice[], length: Length, look: Look, signal: AbortSignal) {
  const subjects: (Subject & { look: Pick<Category, 'picture' | 'photo'> })[] = []
  for (const { subject, files, cards: withCards } of choices) {
    const cards: Card[] = await listCards({ categoryId: subject?.id ?? '' })
    const blocks = []
    for (const file of byAge(files)) blocks.push(...fromFile({ name: file.name, parts: await textOf(file), notes: await listNotes(file.id), cards: cards.filter((c) => c.documentId === file.id) }, length))
    if (withCards) blocks.push(...fromCards(cards.filter((c) => !c.documentId)))
    if (blocks.length) subjects.push({ name: subject?.name ?? (files.length === 1 ? fileTitle(files[0]!.name) : 'My notes'), colors: pageColors(toHex(subject?.color ?? 'sand')), blocks, look: subject ?? { picture: 'papers' } })
  }
  if (!subjects.length) return null
  signal.throwIfAborted()
  const { bytes, pages } = await build({ subjects: subjects.map(({ name, colors, blocks }) => ({ name, colors, blocks })), look, art: look.design === 'otter' }, subjects.map((s) => s.look), signal)
  const name = subjects.length > 1 ? 'My reviewer' : `${subjects[0]!.name.replace(/[\\/:*?"<>|\s]+/g, ' ').trim()} reviewer`
  return { blob: new Blob([bytes], { type: 'application/pdf' }), pages, name: `${name}.pdf` }
}
