import type { Reading } from '../core/ingest/types'
import { READER, db, fresh, type Doc, type Kind, type Original, type StoredOriginal } from './db'

/** Unsorted files have an empty category. */
export const UNSORTED = ''
const DAY = 86_400_000

export const listDocuments = async () => (await db.documents.where('deletedAt').equals(0).toArray()).sort((a, b) => b.createdAt - a.createdAt)

export async function getDocument(id: string) {
  const found = await db.documents.get(id)
  return found && !found.deletedAt ? found : null
}

export const listParts = async (documentId: string) =>
  (await db.parts.where('documentId').equals(documentId).toArray()).filter((p) => !p.deletedAt).sort((a, b) => a.n - b.n)

export type NewFile = { name: string; kind: Kind; hash: string; blob: Blob; categoryId: string }

/** Turning a file into bytes needs all of it in memory at once, so very large ones are not tried. */
const MOST_BYTES = 400_000_000

/** Saves files as they are, and as plain bytes when the browser refuses. `write` must be safe to run again after failing. */
export async function keepOriginals<T>(files: Original[], write: (rows: StoredOriginal[]) => Promise<T>): Promise<T> {
  try {
    return await write(files)
  } catch (e) {
    if (!files.length || /quota/i.test(e instanceof Error ? e.name + e.message : '') || files.reduce((n, f) => n + f.blob.size, 0) > MOST_BYTES) throw e
    return write(await Promise.all(files.map(async ({ id, blob }) => ({ id, bytes: await blob.arrayBuffer(), type: blob.type, name: blob instanceof File ? blob.name : '' }))))
  }
}

export async function getOriginal(id: string): Promise<Original | undefined> {
  const row = await db.originals.get(id)
  if (!row || 'blob' in row) return row
  return { id, blob: row.name ? new File([row.bytes], row.name, { type: row.type }) : new Blob([row.bytes], { type: row.type }) }
}

/** Returns the existing file instead when the same content was already added. */
export const addDocument = ({ name, kind, hash, blob, categoryId }: NewFile) => {
  const base = fresh()
  return keepOriginals([{ id: base.id, blob }], (rows) =>
    db.transaction('rw', db.documents, db.originals, async () => {
      const existing = await db.documents.where('hash').equals(hash).filter((d) => !d.deletedAt).first()
      if (existing) return { existing }
      const doc: Doc = {
        ...base,
        categoryId,
        placedBy: categoryId ? 'you' : 'auto',
        suggestion: '',
        name,
        kind,
        size: blob.size,
        hash,
        status: 'waiting',
        error: '',
        unit: 'page',
        partCount: 0,
        overview: '',
        engine: '',
      }
      await db.documents.add(doc)
      await db.originals.bulkPut(rows)
      return { added: doc }
    }),
  )
}

export const updateDocument = (id: string, changes: Partial<Doc>) => db.documents.update(id, { ...changes, updatedAt: Date.now() })

/** Keeps one piece of a long file while the rest is still being read. */
export const savePart = async (documentId: string, part: { n: number; text: string; seconds: number }) => db.parts.add({ ...fresh(), documentId, title: '', topic: '', ...part })

/** Frees the space of a recording. Its transcript, notes and scores stay. */
export const removeOriginal = (id: string) => db.originals.delete(id)

/** Replaces the text of a file. Running it twice leaves one copy. */
export const saveReading = (documentId: string, { unit, parts }: Reading) =>
  db.transaction('rw', db.documents, db.parts, async () => {
    await db.parts.where('documentId').equals(documentId).delete()
    await db.parts.bulkAdd(parts.map((p, i) => ({ ...fresh(), documentId, n: i + 1, title: p.title, text: p.text, topic: '', seconds: p.seconds ?? 0 })))
    await updateDocument(documentId, { status: 'ready', error: '', unit, partCount: parts.length, reader: READER })
  })

/** Your own choice is final: auto-detect only ever fills in files you have not placed. */
export const placeAutomatically = (id: string, categoryId: string, suggestion: string) =>
  db.transaction('rw', db.documents, db.categories, db.cards, async () => {
    const doc = await db.documents.get(id)
    if (!doc || doc.placedBy === 'you' || doc.categoryId) return false
    const category = categoryId ? await db.categories.get(categoryId) : undefined
    const target = category && !category.deletedAt ? categoryId : UNSORTED
    await updateDocument(id, { categoryId: target, suggestion })
    await db.cards.where('documentId').equals(id).modify({ categoryId: target, updatedAt: Date.now() })
    return target !== UNSORTED
  })

type Place = Pick<Doc, 'id' | 'categoryId' | 'placedBy' | 'suggestion'>

const place = (places: Place[]) =>
  db.transaction('rw', db.documents, db.cards, async () => {
    for (const { id, ...where } of places) {
      await updateDocument(id, where)
      await db.cards.where('documentId').equals(id).modify({ categoryId: where.categoryId, updatedAt: Date.now() })
    }
  })

/** Moves files and returns a function that puts them back. */
export async function moveDocuments(ids: string[], categoryId: string) {
  const before = (await db.documents.bulkGet(ids)).filter((d): d is Doc => !!d)
  await place(before.map((d) => ({ id: d.id, categoryId, placedBy: 'you', suggestion: '' })))
  return () => place(before)
}

export async function deleteDocuments(ids: string[]) {
  const now = Date.now()
  await db.documents.where('id').anyOf(ids).modify({ deletedAt: now, updatedAt: now })
  return () => db.documents.where('id').anyOf(ids).modify({ deletedAt: 0, updatedAt: Date.now() })
}

/** Deletes a subject. Its files go to another subject or Unsorted, or are deleted with it. Returns an undo. */
export async function removeCategory(id: string, files: { moveTo: string } | 'delete') {
  const ids = (await listDocuments()).filter((d) => d.categoryId === id).map((d) => d.id)
  const undoFiles = files === 'delete' ? await deleteDocuments(ids) : await moveDocuments(ids, files.moveTo)
  const { deleteCategory, restoreCategory } = await import('./categories')
  await deleteCategory(id)
  return async () => {
    await restoreCategory(id)
    await undoFiles()
  }
}

/** Frees the space of files deleted over 30 days ago. Your answers and scores stay. */
export async function clearOldDeleted(now = Date.now()) {
  const old = await db.documents.where('deletedAt').between(1, now - 30 * DAY).primaryKeys()
  await db.transaction('rw', [db.originals, db.parts, db.notes], async () => {
    await db.originals.bulkDelete(old)
    await db.parts.where('documentId').anyOf(old).delete()
    await db.notes.where('documentId').anyOf(old).delete()
  })
  return old.length
}
