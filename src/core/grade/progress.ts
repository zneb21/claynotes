import type { Answer } from '../../data/db'

export const GOAL_DAYS = 3
const ENOUGH = 3
const WEAK_BELOW = 0.75

export type TopicProgress = {
  documentId: string
  topic: string
  total: number
  correct: number
  /** Out of the latest four answers. */
  recentCorrect: number
  recentTotal: number
  /** How well it is known, with newer answers counting for more. */
  mastery: number
  /** Different days it was answered correctly, up to three. */
  days: number
  state: 'new' | 'weak' | 'good'
  last: number
}

type Row = Pick<Answer, 'documentId' | 'topic' | 'correct' | 'createdAt'>
export const topicKey = (documentId: string, topic: string) => `${documentId}\n${topic}`
/** The local date as 2026-12-31. Built by hand because the browser's formatter is slow over thousands of answers. */
export function dayOf(time: number) {
  const d = new Date(time)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function progressByTopic(answers: Row[]): Map<string, TopicProgress> {
  const groups = Map.groupBy([...answers].sort((a, b) => b.createdAt - a.createdAt), (a) => topicKey(a.documentId, a.topic))
  return new Map(
    [...groups].map(([key, list]) => {
      const correct = list.filter((a) => a.correct).length
      let weight = 0
      let right = 0
      list.forEach((a, i) => {
        weight += 0.8 ** i
        if (a.correct) right += 0.8 ** i
      })
      const recent = list.slice(0, 4)
      const mastery = right / weight
      return [
        key,
        {
          documentId: list[0]!.documentId,
          topic: list[0]!.topic,
          total: list.length,
          correct,
          recentCorrect: recent.filter((a) => a.correct).length,
          recentTotal: recent.length,
          mastery,
          days: Math.min(GOAL_DAYS, new Set(list.filter((a) => a.correct).map((a) => dayOf(a.createdAt))).size),
          state: list.length < ENOUGH ? 'new' : mastery < WEAK_BELOW ? 'weak' : 'good',
          last: list[0]!.createdAt,
        },
      ]
    }),
  )
}
