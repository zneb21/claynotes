import type { Answer, Question, QuestionType } from '../../data/db'
import { topicKey, type TopicProgress } from '../grade/progress'
import { shuffle } from '../text'

export type Want = { count: number; types: QuestionType[]; difficulty: 'any' | 'easy' | 'hard'; topics?: string[] }

const easy = { any: [1, 2, 3], easy: [1, 2], hard: [2, 3] }

export const matching = (questions: Question[], want: Omit<Want, 'count'>) =>
  questions.filter(
    (q) =>
      !q.reported &&
      want.types.includes(q.type) &&
      easy[want.difficulty].includes(q.difficulty) &&
      (!want.topics?.length || want.topics.includes(topicKey(q.documentId, q.topic))),
  )

/**
 * Chooses what helps most: missed questions, then weak topics, then ones not seen yet.
 * Two questions about the same sentence are kept apart, because one can give the other away.
 */
export function pickQuestions(questions: Question[], answers: Answer[], progress: Map<string, TopicProgress>, want: Want, random = Math.random): Question[] {
  const last = new Map<string, Answer>()
  for (const a of answers) if ((last.get(a.questionId)?.createdAt ?? -1) < a.createdAt) last.set(a.questionId, a)
  const rank = (q: Question) => {
    const a = last.get(q.id)
    const weak = progress.get(topicKey(q.documentId, q.topic))?.state === 'weak' ? -1 : 0
    // A confident mistake comes back before any other.
    return (a ? (a.correct ? 6 : a.sure ? 0 : 1) : 3) + weak
  }
  const queue = shuffle(matching(questions, want), random).sort((a, b) => rank(a) - rank(b))
  const chosen: Question[] = []
  const facts = new Set<string>()
  const perTopic = new Map<string, number>()
  const topics = new Set(queue.map((q) => topicKey(q.documentId, q.topic))).size
  const fair = Math.ceil((want.count / Math.max(1, topics)) * 1.5)
  for (const strict of [true, false])
    for (const q of queue) {
      if (chosen.length >= want.count) break
      const topic = topicKey(q.documentId, q.topic)
      if (facts.has(`${q.documentId}${q.quote}`) || (strict && (perTopic.get(topic) ?? 0) >= fair)) continue
      facts.add(`${q.documentId}${q.quote}`)
      perTopic.set(topic, (perTopic.get(topic) ?? 0) + 1)
      chosen.push(q)
    }
  return shuffle(chosen, random)
}
