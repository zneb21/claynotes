import { expect, test } from 'vitest'
import { findMistakes, confidence } from '../grade/mistakes'
import { plain, search, type Entry } from '../search/search'
import { calendar, daysUntil, planExam } from './plan'

const topics = ['Cells', 'Leaves', 'Water'].map((name) => ({ name, days: 0 }))

test('spreads every topic over three different days before the exam', () => {
  const plan = planExam('2027-01-10', topics, '2027-01-01')
  expect(plan[0]).toEqual({ date: '2027-01-01', topics: ['Cells'] })
  expect(plan.at(-1)!.date < '2027-01-10').toBe(true)
  for (const { name } of topics) expect(plan.filter((d) => d.topics.includes(name))).toHaveLength(3)
  expect(Math.max(...plan.map((d) => d.topics.length))).toBe(1)
})

test('fits everything when time is short, and skips finished days', () => {
  expect(planExam('2027-01-02', topics, '2027-01-01')).toEqual([{ date: '2027-01-01', topics: ['Cells', 'Leaves', 'Water'] }])
  expect(planExam('2027-01-05', [{ name: 'Cells', days: 2 }], '2027-01-01')).toHaveLength(1)
  expect(planExam('2026-12-30', topics, '2027-01-01')).toEqual([])
  expect(daysUntil('2027-03-01', '2027-02-27')).toBe(2)
})

test('writes a calendar that follows the format', () => {
  const text = calendar({ id: 'x', name: 'Midterm, part 1', date: '2027-01-31' }, 'Biology', [{ date: '2027-01-30', topics: ['A very long topic name that goes on for more than one line of the file'.repeat(2)] }])
  expect(text).toContain('SUMMARY:Biology: Midterm\\, part 1\r\n')
  expect(text).toContain('DTSTART;VALUE=DATE:20270131\r\nDTEND;VALUE=DATE:20270201')
  expect(Math.max(...text.split('\r\n').map((l) => l.length))).toBeLessThanOrEqual(75)
  expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(2)
})

const day = (n: number) => new Date(2027, 0, n, 12).getTime()
const answer = (questionId: string, n: number, correct: number, sure = 0) => ({ questionId, documentId: 'd', topic: 't', correct, sure, createdAt: day(n) })

test('a mistake stays until it is right on three different days', () => {
  const start = [answer('a', 1, 0), answer('b', 1, 0, 1), answer('c', 1, 1)]
  expect(findMistakes(start, day(1)).map((m) => m.questionId)).toEqual(['b', 'a'])
  const once = [...start, answer('b', 2, 1), answer('b', 2, 1)]
  expect(findMistakes(once, day(2)).map((m) => [m.questionId, m.doneToday])).toEqual([['a', false], ['b', true]])
  const twice = [...once, answer('b', 3, 1)]
  expect(findMistakes(twice, day(3)).find((m) => m.questionId === 'b')?.daysRight).toBe(2)
  expect(findMistakes([...twice, answer('b', 4, 1)], day(4)).map((m) => m.questionId)).toEqual(['a'])
  expect(findMistakes([...once, answer('b', 3, 0)], day(3))[0]).toMatchObject({ questionId: 'b', daysRight: 0 })
})

test('compares feeling sure with being right', () => {
  expect(confidence([{ correct: 1, sure: 1, skipped: 0 }, { correct: 0, sure: 1, skipped: 0 }, { correct: 0, sure: 0, skipped: 1 }])).toEqual({ sure: { right: 1, total: 2 }, guess: { right: 0, total: 0 } })
})

test('search needs every word, ignores accents, and is fast on a large library', () => {
  const make = (kind: Entry['kind'], title: string, text: string): Entry => ({ kind, title, text, where: '', link: '', plain: plain(`${title} ${text}`) })
  const entries = [make('text', '', `${'Filler words here. '.repeat(30)}The Calvin cycle builds sugar.`), make('note', 'What is the Calvin cycle?', 'It builds sugar.'), make('card', 'José Rizal', 'Writer')]
  expect(search(entries, 'calvin sugar').map((h) => h.kind)).toEqual(['note', 'text'])
  expect(search(entries, 'calvin')[1]!.snippet).toMatch(/^….*Calvin cycle/)
  expect(search(entries, 'jose')).toHaveLength(1)
  expect(search(entries, 'calvin rizal')).toEqual([])
  const many = Array.from({ length: 5000 }, (_, i) => make('card', `Card ${i}`, `Some answer about number ${i} and its meaning in the course.`))
  const start = performance.now()
  expect(search(many, 'answer 4999')).toHaveLength(1)
  expect(performance.now() - start).toBeLessThan(200)
})
