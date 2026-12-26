import 'fake-indexeddb/auto'
import JSZip from 'jszip'
import { beforeEach, expect, test } from 'vitest'
import { exportBackup, importBackup } from './backup'
import { addCategory, listCategories } from './categories'
import { db, fresh, type Card } from './db'
import { addDocument, clearOldDeleted, deleteDocuments, getDocument, getOriginal, listDocuments, listParts, moveDocuments, placeAutomatically, removeCategory, saveReading } from './documents'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

const file = async (hash: string, categoryId = '') => (await addDocument({ name: hash, kind: 'text', hash, blob: new Blob(['hello']), categoryId })).added!
const subject = (name: string) => addCategory({ name, color: 'sky', picture: 'plant' })
const card = (documentId: string, categoryId: string): Card => ({ ...fresh(), documentId, categoryId, topic: '', front: 'a', back: 'b', part: 1, source: 'you', due: 0, memory: {} })
const dump = async () => ({ docs: await listDocuments(), cats: await listCategories(), parts: await db.parts.toArray(), cards: await db.cards.toArray() })

test('the same content is only stored once, unless it was deleted', async () => {
  const doc = await file('one')
  expect((await addDocument({ name: 'copy', kind: 'text', hash: 'one', blob: new Blob(['hello']), categoryId: '' })).existing?.id).toBe(doc.id)
  await deleteDocuments([doc.id])
  expect((await file('one')).id).not.toBe(doc.id)
})

test('auto-detect never moves a file you placed', async () => {
  const [bio, eco] = [await subject('Biology'), await subject('Economics')]
  const direct = await file('direct', bio)
  const moved = await file('moved')
  await placeAutomatically(moved.id, eco, '')
  expect((await getDocument(moved.id))?.categoryId).toBe(eco)
  await moveDocuments([moved.id], '')
  for (const doc of [direct, moved]) expect(await placeAutomatically(doc.id, eco, '')).toBe(false)
  expect((await getDocument(direct.id))?.categoryId).toBe(bio)
  expect((await getDocument(moved.id))?.categoryId).toBe('')
})

test('moving files takes their cards along, and undo puts both back', async () => {
  const bio = await subject('Biology')
  const doc = await file('a')
  await db.cards.add(card(doc.id, ''))
  const undo = await moveDocuments([doc.id], bio)
  expect((await db.cards.toArray())[0]!.categoryId).toBe(bio)
  await undo()
  expect((await db.cards.toArray())[0]!.categoryId).toBe('')
  expect((await getDocument(doc.id))?.placedBy).toBe('auto')
})

test('deleting a subject keeps or deletes its files, and can be undone', async () => {
  const bio = await subject('Biology')
  const doc = await file('a', bio)
  const undo = await removeCategory(bio, { moveTo: '' })
  expect((await getDocument(doc.id))?.categoryId).toBe('')
  await undo()
  expect((await getDocument(doc.id))?.categoryId).toBe(bio)
  const undoAll = await removeCategory(bio, 'delete')
  expect(await listDocuments()).toEqual([])
  await undoAll()
  expect(await listDocuments()).toHaveLength(1)
})

test('reading a file twice keeps one copy of its text', async () => {
  const doc = await file('a')
  const read = () => saveReading(doc.id, { unit: 'slide', parts: [{ title: 'T', text: 'x' }, { title: '', text: 'y' }] })
  await read()
  await read()
  expect((await listParts(doc.id)).map((p) => p.n)).toEqual([1, 2])
})

test('space is only freed for files deleted over 30 days ago', async () => {
  const doc = await file('a')
  await deleteDocuments([doc.id])
  expect(await clearOldDeleted()).toBe(0)
  expect(await clearOldDeleted(Date.now() + 31 * 86_400_000)).toBe(1)
  expect(await db.originals.count()).toBe(0)
})

test('a backup restores everything on another device, and twice changes nothing', async () => {
  const bio = await subject('Biology')
  const doc = await file('a', bio)
  await saveReading(doc.id, { unit: 'page', parts: [{ title: 'T', text: 'x' }] })
  await db.cards.add(card(doc.id, bio))
  const before = await dump()
  const backup = await exportBackup({ originals: true })
  await db.delete()
  await db.open()
  expect(await importBackup(backup)).toMatchObject({ files: 1, updated: 0 })
  expect(await dump()).toEqual(before)
  expect(await db.originals.count()).toBe(1)
  expect(await importBackup(backup)).toEqual({ added: 0, updated: 0, files: 0 })
})

test('merging keeps newer edits here and never loses review progress to a study pack', async () => {
  const bio = await subject('Biology')
  const mine = { ...card('', bio), id: 'c', front: 'old', due: 500, memory: { lastReviewAt: 9 } }
  await db.cards.add({ ...mine, front: 'new', memory: {}, due: 0, updatedAt: mine.updatedAt + 5 })
  const pack = await exportBackup({ originals: true, categoryId: bio })
  await db.cards.put(mine)
  await importBackup(pack)
  expect(await db.cards.get('c')).toMatchObject({ front: 'new', due: 500, memory: { lastReviewAt: 9 } })
})

test('a damaged or foreign backup changes nothing', async () => {
  await expect(importBackup(new Blob(['nope']))).rejects.toThrow('not a Claynotes backup')
  const zip = new JSZip()
  zip.file('claynotes.json', '{"app":"claynotes","format":1}')
  zip.file('categories.json', '[{"id":"x","name":5}]')
  await expect(importBackup(new Blob([(await zip.generateAsync({ type: 'uint8array' })) as BlobPart]))).rejects.toThrow('damaged')
  zip.file('claynotes.json', '{"app":"claynotes","format":99}')
  await expect(importBackup(new Blob([(await zip.generateAsync({ type: 'uint8array' })) as BlobPart]))).rejects.toThrow('newer')
  expect(await listCategories()).toEqual([])
})

test('sorting a file for you takes its cards along', async () => {
  const bio = await subject('Biology')
  const doc = await file('a')
  await db.cards.add(card(doc.id, ''))
  await placeAutomatically(doc.id, bio, '')
  expect((await db.cards.toArray())[0]?.categoryId).toBe(bio)
})

test('your own colour and picture survive a backup, but only real pictures are let in', async () => {
  const photo = 'data:image/png;base64,iVBORw0KGgo='
  const id = await addCategory({ name: 'Art', color: '#12ab9f', picture: 'palette', photo })
  const backup = await exportBackup({ originals: false })
  await db.categories.clear()
  await importBackup(backup)
  expect(await db.categories.get(id)).toMatchObject({ color: '#12ab9f', picture: 'palette', photo })

  await db.categories.update(id, { photo: 'data:image/svg+xml;base64,PHN2Zz4=' })
  await expect(importBackup(await exportBackup({ originals: false }))).rejects.toThrow('damaged')
})

test('files are kept as plain bytes when the browser refuses to store them, as Safari can', async () => {
  const refuse = (_: unknown, row: object) => {
    if ('blob' in row) throw new DOMException('Error preparing Blob/File data', 'UnknownError')
  }
  db.originals.hook('creating', refuse)
  try {
    const { added } = await addDocument({ name: 'Lecture', kind: 'text', hash: 'h', blob: new File(['Hello'], 'Lecture.txt', { type: 'text/plain' }), categoryId: '' })
    const kept = (await getOriginal(added!.id))!.blob as File
    expect([await kept.text(), kept.name, kept.type]).toEqual(['Hello', 'Lecture.txt', 'text/plain'])
    expect(await listDocuments()).toHaveLength(1)
    const backup = await exportBackup({ originals: true })
    await db.originals.clear()
    await db.documents.clear()
    expect(await importBackup(backup)).toMatchObject({ added: 1, files: 1 })
    expect(await (await getOriginal(added!.id))!.blob.text()).toBe('Hello')
  } finally {
    db.originals.hook('creating').unsubscribe(refuse)
  }
})
