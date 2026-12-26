import type { Question } from '../data/db'
import { shuffle } from '../core/text'
import { go } from './route'
import { store } from './store'

export type Run = {
  title: string
  mode: 'practice' | 'exam'
  questions: Question[]
  /** Answer order for each question, fixed so it does not change on reload. */
  choices: string[][]
  given: { text: string; sure: boolean }[]
  at: number
  startedAt: number
  /** When time runs out, or 0 for no limit. */
  endsAt: number
}

const KEY = 'claynotes-quiz'
const read = (): Run | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Run | null
  } catch {
    return null
  }
}

/** The quiz in progress. It is saved as you go, so closing the app never loses it. */
const run = store<Run | null>(read())
export const useRun = run.use
export const getRun = run.get
export function setRun(next: Run | null) {
  run.set(next)
  if (next) localStorage.setItem(KEY, JSON.stringify(next))
  else localStorage.removeItem(KEY)
}

export function startQuiz(title: string, questions: Question[], mode: Run['mode'] = 'practice', minutes = 0) {
  const now = Date.now()
  setRun({
    title,
    mode,
    questions,
    choices: questions.map((q) => (q.type === 'choice' ? shuffle([q.answer, ...q.wrong]) : q.type === 'truefalse' ? ['True', 'False'] : [])),
    given: [],
    at: 0,
    startedAt: now,
    endsAt: minutes ? now + minutes * 60_000 : 0,
  })
  go('quiz/run')
}

/** What the quiz setup page starts with when it is opened from a file or subject. */
export const quizScope = store('')
