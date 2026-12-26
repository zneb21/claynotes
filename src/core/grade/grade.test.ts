import { expect, test } from 'vitest'
import { isCorrect, percent } from './grade'
import { progressByTopic, topicKey } from './progress'

const q = { type: 'identify' as const, answer: 'mitochondrion', accept: ['powerhouse of the cell'], wrong: ['ribosome'] }

test('accepts capitals, plurals, articles, accents, listed synonyms and one typo', () => {
  for (const given of ['Mitochondrion', ' the mitochondrion. ', 'mitochondrian', 'mitohcondrion', 'Powerhouse of the cell']) expect(isCorrect(q, given)).toBe(true)
  expect(isCorrect({ ...q, answer: 'enzymes' }, 'Enzyme')).toBe(true)
  expect(isCorrect({ ...q, answer: 'éclair' }, 'eclair')).toBe(true)
})

test('refuses blanks, other terms, near-miss terms and wrong numbers', () => {
  for (const given of ['', '   ', 'ribosome', 'mito']) expect(isCorrect(q, given)).toBe(false)
  expect(isCorrect({ ...q, answer: 'adduction', wrong: ['abduction'] }, 'abduction')).toBe(false)
  expect(isCorrect({ ...q, answer: '1945' }, '1944')).toBe(false)
  expect(isCorrect({ ...q, answer: '-5' }, '5')).toBe(false)
})

test('choices must match exactly', () => {
  expect(isCorrect({ type: 'choice', answer: 'A cell', accept: [], wrong: [] }, 'A cell')).toBe(true)
  expect(isCorrect({ type: 'choice', answer: 'A cell', accept: [], wrong: [] }, 'A cel')).toBe(false)
})

test('percentages', () => {
  expect([percent(10, 12), percent(0, 0), percent(1, 3)]).toEqual([83, 0, 33])
})

const at = (day: number, correct: number) => ({ documentId: 'd', topic: 't', correct, createdAt: new Date(2026, 0, day, 12).getTime() })
const of = (...rows: ReturnType<typeof at>[]) => progressByTopic(rows).get(topicKey('d', 't'))!

test('a topic is only called weak after three answers, and newer answers count more', () => {
  expect(of(at(1, 0), at(1, 0)).state).toBe('new')
  expect(of(at(1, 0), at(2, 0), at(3, 1)).state).toBe('weak')
  expect(of(at(1, 0), at(2, 1), at(3, 1), at(4, 1), at(5, 1)).state).toBe('good')
  expect(of(at(1, 1), at(2, 1), at(3, 1), at(4, 0), at(5, 0)).state).toBe('weak')
})

test('counts different days, not repeated answers on one day', () => {
  expect(of(at(1, 1), at(1, 1), at(1, 1)).days).toBe(1)
  expect(of(at(1, 1), at(2, 1), at(3, 1), at(4, 1)).days).toBe(3)
})
