import type { Question } from '../../data/db'
import { stem } from '../text'

const simple = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+\-*/=.%]+/gu, ' ')
    .trim()
    .replace(/^(the|an?|ang|mga) /, '')
    .replace(/[.]$/, '')

const folded = (s: string) => simple(s).replace(/-/g, ' ').split(' ').map(stem).join(' ')

/** True when one letter is added, missing, changed, or swapped with its neighbour. */
export function oneTypo(a: string, b: string): boolean {
  if (a === b) return true
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (a[i] && a[i] === b[i]) i++
  if (a.length !== b.length) {
    const [long, short] = a.length > b.length ? [a, b] : [b, a]
    return long.slice(i + 1) === short.slice(i)
  }
  return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
}

type Graded = Pick<Question, 'type' | 'answer' | 'accept' | 'wrong'>

/** Plain code decides every grade. No AI is involved. */
export function isCorrect(q: Graded, given: string): boolean {
  if (q.type === 'choice' || q.type === 'truefalse') return given === q.answer
  const mine = folded(given)
  if (!mine) return false
  const right = [q.answer, ...q.accept].map(folded)
  if (right.includes(mine)) return true
  // A typo is forgiven, but not when it spells another term, like "abduction" for "adduction".
  if (/\d/.test(mine) || mine.length < 5 || q.wrong.some((w) => oneTypo(folded(w), mine))) return false
  return right.some((r) => r.length >= 5 && !/\d/.test(r) && oneTypo(r, mine))
}

export const percent = (correct: number, total: number) => (total ? Math.round((correct / total) * 100) : 0)
