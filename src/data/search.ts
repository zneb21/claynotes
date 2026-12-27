import { plain, type Entry } from '../core/search/search'
import { db } from './db'
import { listDocuments } from './documents'
import { listCards } from './study'

/** Everything that can be searched, read once when the search page opens. */
export async function readEntries(): Promise<Entry[]> {
  const files = new Map((await listDocuments()).filter((d) => d.status === 'ready').map((d) => [d.id, d]))
  const [notes, cards, parts] = await Promise.all([db.notes.toArray(), listCards(), db.parts.toArray()])
  const entry = (kind: Entry['kind'], title: string, text: string, where: string, link: string): Entry => ({ kind, title, text, where, link, plain: plain(`${title} ${text}`) })
  const fronts = new Set(notes.map((n) => `${n.documentId}${n.question}`))
  return [
    ...[...files.values()].map((d) => entry('file', d.name, d.overview, '', `file/${d.id}`)),
    ...notes.flatMap((n) => (n.deletedAt || !files.has(n.documentId) ? [] : [entry('note', n.question, n.answer, files.get(n.documentId)!.name, `file/${n.documentId}/${n.part || 1}`)])),
    // Cards made from a note would only repeat it.
    ...cards.flatMap((c) => (fronts.has(`${c.documentId}${c.front}`) ? [] : [entry('card', c.front, c.back, files.get(c.documentId)?.name ?? '', c.documentId ? `file/${c.documentId}` : `library/${c.categoryId}`)])),
    ...parts.flatMap((p) => (files.has(p.documentId) ? [entry('text', p.title, p.text.replace(/^(?:# |- )/gm, ''), files.get(p.documentId)!.name, `file/${p.documentId}/${p.n}`)] : [])),
  ]
}
