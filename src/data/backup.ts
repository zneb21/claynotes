import JSZip from 'jszip'
import { z } from 'zod'
import { getOriginal, keepOriginals } from './documents'
import { colors, db, recordTables, type Card, type RecordTable } from './db'

/** 2 added any colour and your own pictures to subjects, and 3 added picture cards. Older backups still open. */
const FORMAT = 3
const text = z.string()
const num = z.number()
const base = { id: text.min(1), createdAt: num, updatedAt: num, deletedAt: num }
const source = z.enum(['rules', 'ai', 'pasted', 'you'])
const level = z.union([z.literal(1), z.literal(2), z.literal(3)])
const color = z.union([z.enum(colors), text.regex(/^#[0-9a-f]{6}$/i)])
/** Only pictures, so a backup from someone else cannot bring in anything that runs. */
const photo = text.max(6_000_000).regex(/^data:image\/(png|jpeg);base64,[a-z0-9+/=]+$/i)
const side = num.min(0).max(1)
const item = { documentId: text, topic: text, part: num, source }

/** Everything in a backup is checked before it is saved, so a damaged file cannot break the app. */
const schemas: Record<RecordTable, z.ZodType<{ id: string; updatedAt: number }>> = {
  categories: z.object({ ...base, name: text.min(1), color, picture: text, photo: photo.optional(), order: num }),
  documents: z.object({
    ...base,
    categoryId: text,
    placedBy: z.enum(['you', 'auto']),
    suggestion: text,
    name: text,
    kind: z.enum(['pdf', 'docx', 'pptx', 'text', 'image', 'audio', 'video']),
    size: num,
    hash: text,
    status: z.enum(['waiting', 'reading', 'ready', 'failed']),
    error: text,
    unit: z.enum(['page', 'slide', 'section', 'time']),
    partCount: num,
    overview: text,
    engine: z.union([source, z.literal('')]),
    reader: num.optional(),
  }),
  parts: z.object({ ...base, documentId: text, n: num, title: text, text, topic: text, seconds: num }),
  notes: z.object({ ...base, ...item, question: text, answer: text, terms: z.array(text), level, order: num }),
  questions: z.object({
    ...base,
    ...item,
    type: z.enum(['choice', 'truefalse', 'blank', 'identify']),
    prompt: text,
    answer: text,
    accept: z.array(text),
    wrong: z.array(text),
    explanation: text,
    quote: text,
    difficulty: level,
    reported: num,
  }),
  cards: z.object({ ...base, ...item, categoryId: text, front: text, back: text, due: num, memory: z.record(text, z.union([num, text])), pictureId: text.optional(), cover: num.optional() }),
  reviews: z.object({ ...base, cardId: text, rating: num }),
  attempts: z.object({ ...base, title: text, documentIds: z.array(text), mode: z.enum(['practice', 'exam']), total: num, correct: num, seconds: num, streak: num.optional() }),
  answers: z.object({ ...base, attemptId: text, questionId: text, documentId: text, topic: text, given: text, correct: num, skipped: num, sure: num }),
  exams: z.object({ ...base, categoryId: text, name: text, date: text }),
  pictures: z.object({ ...base, data: photo, covers: z.array(z.object({ x: side, y: side, w: side, h: side })) }),
}

type Row = { id: string; updatedAt: number } & Record<string, unknown>
type Options = { originals: boolean; categoryId?: string }

/** Recordings stay out because they are too big to pack. Their transcripts are included. */
const packable = (kind: string) => kind !== 'audio' && kind !== 'video'

/** A full backup, or a study pack of one subject. Packs leave out scores and review history. */
export async function exportBackup({ originals, categoryId }: Options, onProgress?: (done: number) => void): Promise<Blob> {
  const zip = new JSZip()
  const rows = Object.fromEntries(await Promise.all(recordTables.map(async (t) => [t, (await db.table(t).toArray()) as Row[]]))) as Record<RecordTable, Row[]>
  if (categoryId !== undefined) {
    const files = new Set(rows.documents.filter((d) => d.categoryId === categoryId && !d.deletedAt).map((d) => d.id))
    rows.categories = rows.categories.filter((c) => c.id === categoryId)
    rows.documents = rows.documents.filter((d) => files.has(d.id))
    for (const t of ['parts', 'notes', 'questions'] as const) rows[t] = rows[t].filter((r) => files.has(r.documentId as string) && !r.deletedAt)
    rows.cards = rows.cards.filter((c) => c.categoryId === categoryId && !c.deletedAt).map((c) => ({ ...c, due: 0, memory: {} }))
    const shown = new Set(rows.cards.map((c) => c.pictureId))
    rows.pictures = rows.pictures.filter((p) => shown.has(p.id))
    rows.reviews = rows.attempts = rows.answers = rows.exams = []
  }
  zip.file('claynotes.json', JSON.stringify({ app: 'claynotes', format: FORMAT, exportedAt: Date.now(), kind: categoryId === undefined ? 'backup' : 'pack' }))
  for (const t of recordTables) zip.file(`${t}.json`, JSON.stringify(rows[t]), { compression: 'DEFLATE' })
  if (originals)
    for (const d of rows.documents) {
      const original = !d.deletedAt && packable(d.kind as string) ? await getOriginal(d.id) : undefined
      if (original) zip.file(`originals/${d.id}`, await original.blob.arrayBuffer(), { compression: 'STORE' })
    }
  const bytes = await zip.generateAsync({ type: 'uint8array' }, (m) => onProgress?.(m.percent / 100))
  return new Blob([bytes as BlobPart], { type: 'application/zip' })
}

/** The newest edit wins, but review progress always follows the latest review. */
function mergeCard(mine: Card, theirs: Card): Card {
  const newest = theirs.updatedAt > mine.updatedAt ? theirs : mine
  const reviewed = Number(theirs.memory.lastReviewAt ?? 0) > Number(mine.memory.lastReviewAt ?? 0) ? theirs : mine
  return { ...newest, due: reviewed.due, memory: reviewed.memory }
}

export type Restored = { added: number; updated: number; files: number }
const damaged = 'This backup is damaged, so nothing was changed.'

/** Merges a backup into this device. Nothing already here is lost, and doing it twice changes nothing. */
export async function importBackup(file: Blob): Promise<Restored> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(await file.arrayBuffer())
  } catch {
    throw new Error('This is not a Claynotes backup.')
  }
  const about = await zip.file('claynotes.json')?.async('string')
  if (!about) throw new Error('This is not a Claynotes backup.')
  const incoming = new Map<RecordTable, Row[]>()
  try {
    const { format } = z.object({ app: z.literal('claynotes'), format: num }).parse(JSON.parse(about))
    if (format > FORMAT) throw new RangeError()
    for (const t of recordTables) incoming.set(t, z.array(schemas[t]).parse(JSON.parse((await zip.file(`${t}.json`)?.async('string')) ?? '[]')) as Row[])
  } catch (e) {
    throw new Error(e instanceof RangeError ? 'This backup is from a newer Claynotes. Update this device first.' : damaged, { cause: e })
  }
  const blobs = await Promise.all(
    incoming.get('documents')!.map(async (d) => {
      const bytes = await zip.file(`originals/${d.id}`)?.async('uint8array')
      return bytes && { id: d.id, blob: new Blob([bytes as BlobPart]) }
    }),
  )
  return keepOriginals(blobs.filter((b) => b !== undefined), async (originals) => {
    const out: Restored = { added: 0, updated: 0, files: 0 }
    await db.transaction('rw', [...recordTables.map((t) => db.table(t)), db.originals], async () => {
      for (const [t, rows] of incoming) {
        const mine = (await db.table(t).bulkGet(rows.map((r) => r.id))) as (Row | undefined)[]
        const write = rows.flatMap((theirs, i) => {
          const own = mine[i]
          if (!own) return out.added++, [theirs]
          const merged = t === 'cards' ? (mergeCard(own as never, theirs as never) as unknown as Row) : theirs.updatedAt > own.updatedAt ? theirs : own
          if (JSON.stringify(merged) === JSON.stringify(own)) return []
          out.updated++
          return [merged]
        })
        await db.table(t).bulkPut(write)
      }
      const have = new Set(await db.originals.toCollection().primaryKeys())
      const missing = originals.filter((b) => !have.has(b.id))
      await db.originals.bulkPut(missing)
      out.files = missing.length
      // A file still being read when it was backed up can only be read again if its original came along.
      await db.documents.filter((d) => (d.status === 'waiting' || d.status === 'reading') && !have.has(d.id) && !missing.some((m) => m.id === d.id))
        .modify({ status: 'failed', error: 'The original file is not on this device. Add it again.' })
    })
    return out
  })
}
