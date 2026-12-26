import 'fake-indexeddb/auto'
import { beforeEach, expect, test } from 'vitest'
import * as c from './categories'
import { db } from './db'

const draft = (name: string) => ({ name, color: 'sky', picture: 'plant' }) as const
const names = async () => (await c.listCategories()).map((x) => x.name)
beforeEach(() => db.categories.clear())

test('keeps subjects in the order they were added', async () => {
  for (const n of ['Biology', 'Economics', 'Art']) await c.addCategory(draft(n))
  expect(await names()).toEqual(['Biology', 'Economics', 'Art'])
})

test('tidies names and refuses empty, long or repeated ones', async () => {
  const id = await c.addCategory(draft('  Computer   Science '))
  expect(await names()).toEqual(['Computer Science'])
  await expect(c.addCategory(draft('computer science'))).rejects.toThrow('already have')
  await expect(c.addCategory(draft('  '))).rejects.toThrow('name')
  await expect(c.addCategory(draft('x'.repeat(41)))).rejects.toThrow('40')
  await c.updateCategory(id, draft('COMPUTER SCIENCE'))
  expect(await names()).toEqual(['COMPUTER SCIENCE'])
})

test('moves subjects and stops at the ends', async () => {
  const a = await c.addCategory(draft('A'))
  const b = await c.addCategory(draft('B'))
  await c.moveCategory(b, -1)
  expect(await names()).toEqual(['B', 'A'])
  await c.moveCategory(b, -1)
  await c.moveCategory(a, 1)
  expect(await names()).toEqual(['B', 'A'])
})

test('undo brings a deleted subject back without a name clash', async () => {
  const id = await c.addCategory(draft('Biology'))
  await c.deleteCategory(id)
  expect(await names()).toEqual([])
  expect(await c.getCategory(id)).toBeNull()
  await c.addCategory(draft('Biology'))
  await c.restoreCategory(id)
  expect((await names()).sort()).toEqual(['Biology', 'Biology 2'])
})
