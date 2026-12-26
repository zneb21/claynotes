import 'fake-indexeddb/auto'
import { beforeEach, expect, test } from 'vitest'
import { biology, computing, economics } from '../../tests/fixtures'
import { writeWithRules } from '../core/generate/rules'
import { pickQuestions } from '../core/quiz/pick'
import { dueCards, NEW_PER_DAY, nextReview, previewReview, wait } from '../core/schedule/schedule'
import { db, type Card, type Question } from './db'
import { addDocument, deleteDocuments } from './documents'
import * as s from './study'

const draft = writeWithRules([biology, economics, computing].map((text, i) => ({ n: i + 1, title: `Part ${'ABC'[i]}`, text })))
let id = ''
beforeEach(async () => {
  await db.delete()
  await db.open()
  id = (await addDocument({ name: 'a', kind: 'text', hash: 'a', blob: new Blob(['x']), categoryId: '' })).added!.id
  await s.saveDraft(id, draft, 'rules')
})

test('a new draft replaces the old one but keeps edits, answers and reviewed cards', async () => {
  const [note] = await s.listNotes(id)
  await s.editItem('notes', note!.id, { answer: 'My own words' })
  const [card] = await s.listCards()
  await s.reviewCard(card!, 3)
  const [question] = await s.listQuestions([id])
  await s.saveAttempt({ title: '', mode: 'practice', seconds: 1 }, [{ question: question!, given: '', sure: false }])
  await s.saveDraft(id, { ...draft, notes: [draft.notes[1]!], questions: [] }, 'ai')
  expect((await s.listNotes(id)).map((n) => n.answer)).toContain('My own words')
  expect(await s.listNotes(id)).toHaveLength(2)
  expect((await s.listCards()).map((c) => c.id)).toContain(card!.id)
  expect(await s.listQuestions([id])).toEqual([])
  expect(await db.questions.get(question!.id)).toBeDefined()
})

test('scores a quiz, counts skips as wrong, and lets you overrule a grade', async () => {
  const list = (await s.listQuestions([id])).filter((q) => q.type === 'identify').slice(0, 3)
  const attemptId = await s.saveAttempt({ title: 'Quiz', mode: 'practice', seconds: 30 }, [
    { question: list[0]!, given: list[0]!.answer.toUpperCase(), sure: true },
    { question: list[1]!, given: 'something else', sure: true },
    { question: list[2]!, given: '', sure: false },
  ])
  const result = (await s.getAttempt(attemptId))!
  expect(result.attempt).toMatchObject({ total: 3, correct: 1 })
  expect(result.answers.filter((a) => a.skipped)).toHaveLength(1)
  const wrong = result.answers.find((a) => a.given === 'something else')!
  await s.countAsRight(wrong.id)
  await s.countAsRight(wrong.id)
  expect((await s.getAttempt(attemptId))!.attempt.correct).toBe(2)
})

test('cards from a deleted file are not due, and a deleted card can come back', async () => {
  const all = (await s.listCards()).length
  const undo = await s.deleteItem('cards', (await s.listCards())[0]!.id)
  expect(await s.listCards()).toHaveLength(all - 1)
  await undo()
  expect(await s.listCards()).toHaveLength(all)
  await deleteDocuments([id])
  expect(await s.listDue()).toEqual([])
})

test('good answers push a card further away each time, and forgetting brings it back soon', async () => {
  const start = Date.UTC(2026, 0, 1)
  let card: Pick<Card, 'due' | 'memory'> = { due: 0, memory: {} }
  let last = 0
  for (let i = 0; i < 4; i++) {
    const now = Math.max(start, card.due)
    card = await nextReview(card, 3, now)
    expect(card.due - now).toBeGreaterThan(last)
    last = card.due - now
  }
  const p = await previewReview(card, card.due)
  expect(p[1]).toBeLessThan(p[2])
  expect(p[2]).toBeLessThan(p[3])
  expect(p[3]).toBeLessThan(p[4])
  expect([wait(1000), wait(3 * 3_600_000), wait(86_400_000), wait(40 * 86_400_000)]).toEqual(['1 min', '3 h', '1 day', '1 mo'])
})

test('limits new cards per day', () => {
  const cards = Array.from({ length: 50 }, (_, i) => ({ id: `${i}`, createdAt: i, due: 0, memory: {} }) as unknown as Card)
  expect(dueCards(cards, [])).toHaveLength(NEW_PER_DAY)
  expect(dueCards(cards, [{ cardId: 'x', createdAt: Date.now() }])).toHaveLength(NEW_PER_DAY - 1)
})

test('a quiz never asks two questions about one sentence, and brings back mistakes first', async () => {
  const questions = await s.listQuestions([id])
  const want = { count: 10, types: ['choice', 'truefalse', 'blank', 'identify'] as Question['type'][], difficulty: 'any' as const }
  const quiz = pickQuestions(questions, [], new Map(), want)
  expect(quiz).toHaveLength(10)
  expect(new Set(quiz.map((q) => q.quote)).size).toBe(10)
  const missed = questions[5]!
  await s.saveAttempt({ title: '', mode: 'practice', seconds: 1 }, [{ question: missed, given: 'nope', sure: true }])
  const { answers, topics } = await s.getProgress()
  expect(pickQuestions(questions, answers, topics, { ...want, count: 1 })[0]!.id).toBe(missed.id)
  expect(pickQuestions(questions, [], new Map(), { ...want, types: ['blank'], count: 3 }).every((q) => q.type === 'blank')).toBe(true)
})
