import { Dexie, type EntityTable } from 'dexie'

export const colors = ['sky', 'pink', 'sage', 'sand'] as const
export const pictures = ['plant', 'coins', 'computer', 'papers'] as const
export type Color = (typeof colors)[number]
export type Picture = (typeof pictures)[number]

export type Category = {
  id: string
  name: string
  color: Color
  picture: Picture
  order: number
  createdAt: number
  updatedAt: number
  /** 0 while in use. Deleted records stay, so imports can merge them and Undo can bring them back. */
  deletedAt: number
}

/**
 * The name and version history are permanent: real study data lives in them.
 * Change the shape only by adding a new version with an upgrade.
 */
export const db = new Dexie('claynotes') as Dexie & { categories: EntityTable<Category, 'id'> }
db.version(1).stores({ categories: 'id, deletedAt' })
