import { categorize } from '../core/categorize/categorize'
import type { Saved } from '../core/ingest/read'
import { kindOf, ReadError } from '../core/ingest/types'
import { writeInBackground } from '../core/generate/write'
import { NEEDS_LISTENER } from '../ai/models'
import { listCategories } from '../data/categories'
import { READER, type Doc } from '../data/db'
import { addDocument, clearOldDeleted, getOriginal, listDocuments, listParts, moveDocuments, placeAutomatically, removeCategory, savePart, saveReading, updateDocument } from '../data/documents'
import { saveDraft } from '../data/study'
import { subjectNamed } from './autoSubject'
import { aiModel, autoSort, speechLanguage } from './prefs'
import { store } from './store'
import { toast } from './toast'
import { improveNew, startWriting } from './writer'

/** How far each file has been read, from 0 to 1. Only kept while the app is open. */
export const reading = store<Record<string, number>>({})
const READING = 'claynotes-reading'

async function hashOf(blob: Blob) {
  const edge = 4_000_000
  // Long recordings are recognised by their size and both ends, so they never load into memory whole.
  const sample = blob.size > edge * 8 ? new Blob([blob.slice(0, edge), blob.slice(-edge)]) : blob
  const digest = await crypto.subtle.digest('SHA-256', await sample.arrayBuffer())
  return `${blob.size}-${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')}`
}

const UNSURE = 'Something went wrong while reading this file. Try again.'

const friendly = (e: unknown) => {
  if (e instanceof ReadError) return e.message
  if (e instanceof Error && e.message === NEEDS_LISTENER) return NEEDS_LISTENER
  if (e instanceof Error && /quota/i.test(e.name + e.message)) return 'This device is out of space. Delete some files, then try again.'
  return UNSURE
}

export type Added = { added: Doc[]; problems: string[] }

/** Saves files on the device, then reads them one at a time in the background. */
export async function addFiles(files: File[], categoryId: string): Promise<Added> {
  const out: Added = { added: [], problems: [] }
  void navigator.storage?.persist?.().catch(() => undefined)
  for (const file of files) {
    try {
      if (!file.size) throw new ReadError('This file is empty.')
      const kind = kindOf(file.name, file.type)
      const { added, existing } = await addDocument({ name: file.name.replace(/\.[^.]+$/, ''), kind, hash: await hashOf(file), blob: file, categoryId })
      if (added) out.added.push(added)
      else if (existing) out.problems.push(`${file.name}: you already added this${existing.name === file.name.replace(/\.[^.]+$/, '') ? '' : ` as ${existing.name}`}.`)
    } catch (e) {
      out.problems.push(`${file.name}: ${friendly(e)}`)
    }
  }
  void runQueue()
  return out
}

/** Puts a new file in the subject that fits, making the subject when you do not have it yet. Unclear files stay in Unsorted. */
async function sort(doc: Doc) {
  if (doc.placedBy === 'you' || doc.categoryId || !autoSort.get()) return
  const textOf = async (id: string) => (await listParts(id)).map((p) => `${p.title}\n${p.text}`).join('\n').slice(0, 20_000)
  const documents = await listDocuments()
  const subjects = await Promise.all(
    (await listCategories()).map(async (c) => ({
      id: c.id,
      name: c.name,
      texts: await Promise.all(documents.filter((d) => d.categoryId === c.id && d.placedBy === 'you').slice(0, 8).map((d) => textOf(d.id))),
    })),
  )
  const match = categorize(`${doc.name}\n${await textOf(doc.id)}`, subjects)
  if (!match.id && !match.suggestion) return
  const { id, made } = match.id ? { id: match.id, made: false } : await subjectNamed(match.suggestion)
  if (!(await placeAutomatically(doc.id, id, ''))) return made ? void (await removeCategory(id, { moveTo: '' })) : undefined
  const name = subjects.find((s) => s.id === id)?.name ?? match.suggestion
  toast(made ? `Made ${name} for ${doc.name}` : `Put ${doc.name} in ${name}`, async () => {
    const alone = (await listDocuments()).filter((d) => d.categoryId === id).every((d) => d.id === doc.id)
    await moveDocuments([doc.id], '')
    if (made && alone) await removeCategory(id, { moveTo: '' })
  })
}

/** Writes notes, questions and cards straight away, with no AI model. */
async function prepare(id: string) {
  await saveDraft(id, await writeInBackground(await listParts(id)), 'rules')
}

/** Pages and stretches read so far. Each saved one shows the file is getting somewhere, so it is not a crash loop. */
async function savedParts(id: string): Promise<Saved> {
  const parts = new Map((await listParts(id)).map((p) => [p.n, p]))
  return {
    get: (n) => parts.get(n),
    all: () => [...parts.values()].sort((a, b) => a.n - b.n),
    set: async (part) => {
      localStorage.setItem(READING, `${id} 0`)
      await savePart(id, part)
    },
  }
}

/** Closing the app stops the reading half way. That is not a fault in the file, so it stays in the queue for next time. */
let closing = false
/** Files that already had their second try. */
const retried = new Set<string>()
addEventListener('pagehide', () => {
  closing = true
  // A crash never gets here, so this does not count as one.
  localStorage.removeItem(READING)
})
addEventListener('pageshow', (e) => {
  closing = false
  if (e.persisted) void runQueue()
})

async function readOne(doc: Doc) {
  // Safari can close a page that runs out of memory. A file that did that twice is not tried a third time.
  const [lastId, tries] = (localStorage.getItem(READING) ?? '').split(' ')
  const attempt = lastId === doc.id ? Number(tries) + 1 : 1
  if (attempt > 2) {
    localStorage.removeItem(READING)
    return updateDocument(doc.id, { status: 'failed', error: 'This file is too big for this device to read. Try a smaller part of it.' })
  }
  localStorage.setItem(READING, `${doc.id} ${attempt}`)
  try {
    await updateDocument(doc.id, { status: 'reading', error: '' })
    const original = await getOriginal(doc.id)
    if (!original) throw new ReadError('The original file is not on this device. Add it again.')
    const { readFile } = await import('../core/ingest/read')
    const result = await readFile(doc.kind, original.blob, (done) => reading.set({ ...reading.get(), [doc.id]: done }), await savedParts(doc.id), speechLanguage.get())
    if (!result.parts.some((p) => p.text.trim() || p.title.trim()))
      throw new ReadError(doc.kind === 'pdf' ? 'No words could be read in this PDF. If it is a scan, try a sharper one.' : doc.kind === 'image' ? 'No words could be read in this picture. Try a sharper, straighter photo.' : doc.kind === 'audio' || doc.kind === 'video' ? 'No speech was heard in this recording.' : 'There is no text in this file.')
    await saveReading(doc.id, result)
    await prepare(doc.id)
    await sort(doc)
    improveNew(doc.id)
  } catch (e) {
    if (closing) return
    if (friendly(e) === UNSURE) {
      console.error(e)
      // Safari stops loading before it says the app is closing, so wait to see if that is why. If not, try once more.
      localStorage.removeItem(READING)
      await new Promise((done) => setTimeout(done, 1500))
      if (closing || !retried.has(doc.id)) return void retried.add(doc.id)
    }
    await updateDocument(doc.id, { status: 'failed', error: friendly(e) })
  } finally {
    localStorage.removeItem(READING)
    reading.set(Object.fromEntries(Object.entries(reading.get()).filter(([id]) => id !== doc.id)))
  }
}

const AGAIN = 'claynotes-reading-again'
const bare = (parts: { title: string; text: string }[]) => parts.map((p) => `${p.title} ${p.text}`).join(' ').replace(/(^|\n| )(?:#|-) /g, '$1').replace(/\s+/g, '')

/**
 * Reads a file from an earlier version once more, because it may come out better now. What you edited, the cards you
 * reviewed and your answers stay. If anything goes wrong, the file is left as it was.
 */
async function readAgain(doc: Doc) {
  const [lastId, tries] = (localStorage.getItem(AGAIN) ?? '').split(' ')
  const attempt = lastId === doc.id ? Number(tries) + 1 : 1
  localStorage.setItem(AGAIN, `${doc.id} ${attempt}`)
  // Notes made elsewhere cannot be made again here.
  const mine = doc.engine === 'rules' || (doc.engine === 'ai' && !!aiModel.get())
  try {
    const original = attempt < 3 && mine ? await getOriginal(doc.id) : undefined
    if (original) {
      const old = await listParts(doc.id)
      const { readFile } = await import('../core/ingest/read')
      // Words that were read from pictures are kept, because reading those again takes minutes.
      const saved: Saved = { get: (n) => (old[n - 1]?.text ? old[n - 1] : undefined), all: () => [], set: async () => undefined }
      const result = await readFile(doc.kind, original.blob, () => undefined, saved)
      if (closing || !(await listDocuments()).some((d) => d.id === doc.id)) return
      if (result.parts.some((p) => p.text.trim()) && bare(result.parts) !== bare(old)) {
        await saveReading(doc.id, result)
        await prepare(doc.id)
        improveNew(doc.id)
        toast(`Tidied the notes of ${doc.name}`)
      }
    }
  } catch (e) {
    if (closing) return
    console.warn(e)
  }
  await updateDocument(doc.id, { reader: READER })
  localStorage.removeItem(AGAIN)
}

let running = false
/** Reads every waiting file, including any left unfinished when the app last closed. */
export async function runQueue() {
  if (running) return
  running = true
  try {
    while (!closing) {
      const next = (await listDocuments()).filter((d) => d.status === 'waiting' || d.status === 'reading').at(-1)
      if (!next) break
      await readOne(next)
    }
    for (const d of await listDocuments()) if (d.status === 'ready' && !d.engine) await prepare(d.id)
    for (const d of await listDocuments()) if (!closing && d.status === 'ready' && (d.reader ?? 1) < READER && ['pdf', 'pptx', 'docx'].includes(d.kind)) await readAgain(d)
  } finally {
    running = false
  }
}

/** Reads recordings that were waiting for the listening model. */
export async function retryRecordings() {
  for (const d of await listDocuments()) if (d.status === 'failed' && d.error === NEEDS_LISTENER) await updateDocument(d.id, { status: 'waiting', error: '' })
  void runQueue()
}

export async function retry(id: string) {
  retried.delete(id)
  await updateDocument(id, { status: 'waiting', error: '' })
  void runQueue()
}

export function startIntake() {
  void runQueue()
  startWriting()
  void clearOldDeleted()
}
