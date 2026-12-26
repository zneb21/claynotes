import type { Answer } from '../../data/db'
import { dayOf, GOAL_DAYS } from './progress'

/** A mistake is fixed after right answers on as many different days as a topic needs. See docs/study-design.md. */
export const FIX_DAYS = GOAL_DAYS
export type Mistake = { questionId: string; documentId: string; topic: string; daysRight: number; doneToday: boolean; sure: boolean; last: number }

type Row = Pick<Answer, 'questionId' | 'documentId' | 'topic' | 'correct' | 'sure' | 'createdAt'>

/** Questions still to fix. Those you felt sure about come first, then the most recent. */
export function findMistakes(answers: Row[], now = Date.now()): Mistake[] {
  const today = dayOf(now)
  return [...Map.groupBy(answers, (a) => a.questionId).values()]
    .flatMap((list) => {
      const sorted = [...list].sort((a, b) => a.createdAt - b.createdAt)
      const at = sorted.findLastIndex((a) => !a.correct)
      if (at < 0) return []
      const wrong = sorted[at]!
      const days = new Set(sorted.slice(at + 1).map((a) => dayOf(a.createdAt)))
      if (days.size >= FIX_DAYS) return []
      return [{ questionId: wrong.questionId, documentId: wrong.documentId, topic: wrong.topic, daysRight: days.size, doneToday: days.has(today), sure: !!wrong.sure, last: wrong.createdAt }]
    })
    .sort((a, b) => Number(a.doneToday) - Number(b.doneToday) || Number(b.sure) - Number(a.sure) || b.last - a.last)
}

export type Confidence = { sure: { right: number; total: number }; guess: { right: number; total: number } }

/** How often you were right when you felt sure, and when you were guessing. */
export function confidence(answers: Pick<Answer, 'correct' | 'sure' | 'skipped'>[]): Confidence {
  const of = (sure: number) => {
    const list = answers.filter((a) => a.sure === sure && !a.skipped)
    return { right: list.filter((a) => a.correct).length, total: list.length }
  }
  return { sure: of(1), guess: of(0) }
}
