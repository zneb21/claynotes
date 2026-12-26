import { expect, test } from 'vitest'
import { biology, computing, economics } from '../../../tests/fixtures'
import { normalize } from './checks'
import { define } from './define'
import { findTopics, writeWithRules } from './rules'

const parts = [biology, economics, computing].map((text, i) => ({ n: i + 1, title: ['Photosynthesis', 'Markets', 'Operating systems'][i]!, text }))
const draft = writeWithRules(parts)

test('finds definitions in several shapes', () => {
  expect(define('A process is a program that is running')).toEqual({ term: 'process', article: 'a', meaning: 'a program that is running' })
  expect(define('The price where demand equals supply is called the equilibrium price.')).toEqual({ term: 'equilibrium price', article: 'the', meaning: 'The price where demand equals supply' })
  expect(define('Osmosis: movement of water across a membrane')).toEqual({ term: 'Osmosis', article: '', meaning: 'movement of water across a membrane' })
  expect(define('Ang pangngalan ay salitang tumutukoy sa tao o bagay.')?.term).toBe('pangngalan')
  expect(define('It is a small pore in the leaf.')).toBeNull()
})

test('every note and question comes from the text and names its page', () => {
  const text = normalize(parts.map((p) => p.text).join(' '))
  expect(draft.notes.length).toBeGreaterThan(8)
  expect(draft.questions.length).toBeGreaterThan(20)
  for (const q of draft.questions) {
    expect(text).toContain(normalize(q.quote))
    expect(normalize(parts[q.part - 1]!.text)).toContain(normalize(q.quote))
    if (q.type === 'choice') expect(new Set([q.answer, ...q.wrong].map((x) => x.toLowerCase())).size).toBe(4)
    if (q.type === 'blank') expect(q.prompt).toContain('_____')
    if (q.type !== 'truefalse' && q.answer.length < 30) expect(normalize(` ${q.prompt} `)).not.toContain(` ${normalize(q.answer)} `)
  }
  expect(new Set(draft.questions.map((q) => q.type)).size).toBe(4)
})

test('uses headings as topics and skips pages like references', () => {
  expect(findTopics(parts).map((t) => t.name)).toEqual(['Photosynthesis', 'Markets', 'Operating systems'])
  expect(findTopics([...parts, { n: 4, title: 'References', text: 'x'.repeat(400) }])).toHaveLength(3)
  expect(findTopics([{ n: 1, title: '', text: biology }])[0]!.name).not.toBe('')
})

test('gives the same result every time and copes with almost no text', () => {
  expect(writeWithRules(parts)).toEqual(draft)
  expect(writeWithRules([{ n: 1, title: '', text: 'Hi.' }])).toMatchObject({ notes: [], questions: [] })
  expect(writeWithRules([])).toMatchObject({ overview: '', notes: [] })
})
