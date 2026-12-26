import { db, type Category } from './db'

export type CategoryDraft = Pick<Category, 'name' | 'color' | 'picture' | 'photo'>
export const MAX_NAME = 40

export async function listCategories() {
  return (await db.categories.where('deletedAt').equals(0).toArray()).sort((a, b) => a.order - b.order)
}

export async function getCategory(id: string) {
  const found = await db.categories.get(id)
  return found && !found.deletedAt ? found : null
}

const same = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'accent' }) === 0

async function checkName(raw: string, exceptId?: string) {
  const name = raw.trim().replace(/\s+/g, ' ')
  if (!name) throw new Error('Give the subject a name.')
  if (name.length > MAX_NAME) throw new Error(`Use ${MAX_NAME} characters or fewer.`)
  if ((await listCategories()).some((c) => c.id !== exceptId && same(c.name, name)))
    throw new Error(`You already have a subject called ${name}.`)
  return name
}

export const addCategory = (draft: CategoryDraft) =>
  db.transaction('rw', db.categories, async () => {
    const name = await checkName(draft.name)
    const now = Date.now()
    const order = Math.max(-1, ...(await listCategories()).map((c) => c.order)) + 1
    return db.categories.add({ ...draft, name, id: crypto.randomUUID(), order, createdAt: now, updatedAt: now, deletedAt: 0 })
  })

export const updateCategory = (id: string, draft: CategoryDraft) =>
  db.transaction('rw', db.categories, async () => {
    const name = await checkName(draft.name, id)
    await db.categories.update(id, { ...draft, name, updatedAt: Date.now() })
    return id
  })

export async function deleteCategory(id: string) {
  const now = Date.now()
  await db.categories.update(id, { deletedAt: now, updatedAt: now })
}

/** Brings a deleted subject back, renaming it if its name was reused in the meantime. */
export const restoreCategory = (id: string) =>
  db.transaction('rw', db.categories, async () => {
    const category = await db.categories.get(id)
    if (!category?.deletedAt) return
    const names = (await listCategories()).map((c) => c.name)
    let name = category.name
    for (let n = 2; names.some((other) => same(other, name)); n++) name = `${category.name} ${n}`
    await db.categories.update(id, { name, deletedAt: 0, updatedAt: Date.now() })
  })

/** Moves a subject one place earlier (-1) or later (1). */
export const moveCategory = (id: string, by: -1 | 1) =>
  db.transaction('rw', db.categories, async () => {
    const all = await listCategories()
    const from = all.findIndex((c) => c.id === id)
    const other = all[from + by]
    const moving = all[from]
    if (!moving || !other) return
    const updatedAt = Date.now()
    all[from] = other
    all[from + by] = moving
    await db.categories.bulkUpdate(all.map((c, order) => ({ key: c.id, changes: { order, updatedAt } })))
  })
