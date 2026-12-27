import { Dexie, type EntityTable } from 'dexie'

export const colors = ['sky', 'pink', 'sage', 'sand'] as const

type Base = {
  id: string
  createdAt: number
  updatedAt: number
  /** 0 while in use. Deleted records stay, so imports can merge them and Undo can bring them back. */
  deletedAt: number
}

export type Category = Base & {
  name: string
  /** One of `colors`, or any colour as #rrggbb. */
  color: string
  /** The name of a clay picture. */
  picture: string
  /** Your own picture as a small data URL. It is shown in place of `picture`. */
  photo?: string | undefined
  order: number
}

export type Kind = 'pdf' | 'docx' | 'pptx' | 'text' | 'image' | 'audio' | 'video'
export type Unit = 'page' | 'slide' | 'section' | 'time'
export type Source = 'rules' | 'ai' | 'pasted' | 'you'

export type Doc = Base & {
  /** Empty means Unsorted. */
  categoryId: string
  /** Auto-detect never moves a file that you placed. */
  placedBy: 'you' | 'auto'
  /** A subject name to offer when nothing matched well enough. */
  suggestion: string
  name: string
  kind: Kind
  size: number
  hash: string
  status: 'waiting' | 'reading' | 'ready' | 'failed'
  error: string
  unit: Unit
  partCount: number
  overview: string
  /** Which engine wrote the current notes. Empty until they exist. */
  engine: Source | ''
  /** Which version of the reader made the text. Files from before there were versions have none. */
  reader?: number | undefined
}

/** Raise this when files that were read before would come out better now. */
export const READER = 2

/** One page, slide, section or stretch of a recording. */
export type Part = Base & { documentId: string; n: number; title: string; text: string; topic: string; seconds: number }

/** `level` 1 shows in Short, 2 in Standard and 3 only in Detailed. */
export type Note = Base & {
  documentId: string
  topic: string
  question: string
  answer: string
  terms: string[]
  part: number
  level: 1 | 2 | 3
  order: number
  source: Source
}

export type QuestionType = 'choice' | 'truefalse' | 'blank' | 'identify'
export type Question = Base & {
  documentId: string
  topic: string
  type: QuestionType
  prompt: string
  answer: string
  accept: string[]
  wrong: string[]
  explanation: string
  quote: string
  part: number
  difficulty: 1 | 2 | 3
  source: Source
  reported: number
}

export type Card = Base & {
  /** Empty for a card that belongs to a subject but no file. */
  documentId: string
  categoryId: string
  topic: string
  front: string
  back: string
  part: number
  source: Source
  due: number
  /** The scheduler's own memory of this card. */
  memory: Record<string, number | string>
  /** A picture card asks for one covered label. */
  pictureId?: string | undefined
  cover?: number | undefined
}

/** Where a label is covered, as fractions of the picture, so it fits any size. */
export type Cover = { x: number; y: number; w: number; h: number }
/** One picture shared by all the cards made from it. */
export type Picture = Base & { data: string; covers: Cover[] }

/** Review history is only ever added to. */
export type Review = Base & { cardId: string; rating: number }

export type Attempt = Base & {
  title: string
  documentIds: string[]
  mode: 'practice' | 'exam'
  total: number
  correct: number
  seconds: number
  /** Most right answers in a row. Older quizzes do not have it. */
  streak?: number
}

export type Answer = Base & {
  attemptId: string
  questionId: string
  documentId: string
  topic: string
  given: string
  correct: number
  skipped: number
  sure: number
}

export type Exam = Base & { categoryId: string; name: string; date: string }

/** Kept apart so that listing documents never loads their files. */
export type Original = { id: string; blob: Blob }
/** Safari refuses files in its database in some modes, such as private browsing, so the plain bytes are kept there. */
export type StoredOriginal = Original | { id: string; bytes: ArrayBuffer; type: string; name: string }

/** Everything that belongs to these files. Asking file by file lets the database hand over whole lists at once, which is many times faster than `anyOf`. */
export const ofFiles = async <T extends { documentId: string }>(table: EntityTable<T & { id: string }, 'id'>, ids: string[]): Promise<T[]> => (await Promise.all(ids.map((id) => table.where('documentId').equals(id).toArray()))).flat()

export const recordTables = ['categories', 'documents', 'parts', 'notes', 'questions', 'cards', 'reviews', 'attempts', 'answers', 'exams', 'pictures'] as const
export type RecordTable = (typeof recordTables)[number]

type Tables = {
  categories: Category
  documents: Doc
  parts: Part
  notes: Note
  questions: Question
  cards: Card
  reviews: Review
  attempts: Attempt
  answers: Answer
  exams: Exam
  pictures: Picture
  originals: StoredOriginal
}

/**
 * The name and version history are permanent: real study data lives in them.
 * Change the shape only by adding a new version with an upgrade.
 */
export const db = new Dexie('claynotes') as Dexie & { [T in keyof Tables]: EntityTable<Tables[T], 'id'> }
db.version(1).stores({ categories: 'id, deletedAt' })
db.version(2).stores({
  documents: 'id, categoryId, hash, status, deletedAt',
  parts: 'id, documentId',
  notes: 'id, documentId',
  questions: 'id, documentId',
  cards: 'id, documentId, categoryId, [deletedAt+due]',
  reviews: 'id, cardId, createdAt',
  attempts: 'id, createdAt',
  answers: 'id, attemptId, questionId, documentId, createdAt',
  exams: 'id, categoryId',
  originals: 'id',
})
// Adds picture cards. Nothing older changes, so no upgrade step is needed.
db.version(3).stores({ pictures: 'id' })

export function fresh(): Base {
  const now = Date.now()
  return { id: crypto.randomUUID(), createdAt: now, updatedAt: now, deletedAt: 0 }
}
