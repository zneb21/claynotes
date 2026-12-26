import type { Note, Question } from '../../data/db'

export type SourcePart = { n: number; title: string; text: string }
export type DraftNote = Pick<Note, 'topic' | 'question' | 'answer' | 'terms' | 'part' | 'level' | 'order'>
export type DraftItem = Pick<Question, 'topic' | 'type' | 'prompt' | 'answer' | 'accept' | 'wrong' | 'explanation' | 'quote' | 'part' | 'difficulty'>

/** What every engine produces, whether it is the built-in rules, a model or a pasted reply. */
export type Draft = {
  overview: string
  /** Topic of each page or slide, by its number. */
  topics: Record<number, string>
  notes: DraftNote[]
  questions: DraftItem[]
}
