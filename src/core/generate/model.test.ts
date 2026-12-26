import { expect, test } from 'vitest'
import { biology, economics } from '../../../tests/fixtures'
import { chunk, writeTopic, type Ask } from './model'
import { messages, promptFor, readPasted } from './paste'
import { findTopics, writeWithRules } from './rules'

const parts = [
  { n: 1, title: 'Photosynthesis', text: biology },
  { n: 2, title: 'Markets', text: economics },
]
const topics = findTopics(parts)
const bio = topics[0]!
const quote = 'Carbon dioxide enters the leaf through small pores called stomata.'
const good = { quote, question: 'Where does carbon dioxide enter a leaf?', correct: 'Stomata', wrong: ['Roots', 'Thylakoids', 'Petals'] }
const note = { quote, question: 'How does carbon dioxide get into a leaf?', answer: 'It enters through stomata.', terms: ['stomata', 'missing'] }

/** Answers like a model would. `letters` replaces its answers when it checks its own questions. */
const fake = (questions: unknown[], notes: unknown[], letters?: string): Ask => async (system, user) => {
  if (system.includes('study notes')) return JSON.stringify({ notes })
  if (system.includes('You write multiple')) return `<think></think>${JSON.stringify({ questions })}`
  const blocks = user.split('Questions:\n')[1]!.split('\n\n')
  return JSON.stringify({ answers: blocks.map((b) => letters ?? b.match(/([A-D])\) Stomata/)?.[1] ?? 'X') })
}

test('keeps checked items, finds their page and marks only real terms', async () => {
  const draft = await writeTopic(fake([good, { ...good, question: 'What enters?', quote: 'Leaves breathe through tiny mouths.' }, { ...good, question: 'Are stomata pores?' }], [note, { ...note, question: 'What are the pores called?' }]), bio, writeWithRules(parts))
  expect(draft.questions.filter((q) => q.explanation === quote && q.type === 'choice').map((q) => q.prompt)).toContain(good.question)
  expect(draft.questions.some((q) => q.prompt === 'What enters?' || q.prompt === 'Are stomata pores?')).toBe(false)
  expect(draft.notes[0]).toMatchObject({ terms: ['stomata'], part: 1, topic: bio.name, level: 1 })
})

test('drops questions the model cannot answer itself, and the rules fill the gap', async () => {
  const rules = writeWithRules(parts)
  const draft = await writeTopic(fake([good], [], 'X'), bio, rules)
  expect(draft.questions.some((q) => q.prompt === good.question)).toBe(false)
  expect(draft.questions).toEqual(rules.questions.filter((q) => q.topic === bio.name))
  expect(draft.notes).toEqual(rules.notes.filter((n) => n.topic === bio.name))
})

test('a broken reply never stops the work', async () => {
  expect((await writeTopic(async () => 'Sorry, I cannot', bio, writeWithRules(parts))).notes.length).toBeGreaterThan(1)
})

test('splits long pages without losing words', () => {
  const long = { n: 3, title: '', text: Array.from({ length: 400 }, (_, i) => `Sentence number ${i} is here.`).join(' ') }
  const chunks = chunk([long, parts[0]!])
  expect(chunks.flat().map((p) => p.text).join(' ')).toBe(`${long.text} ${biology.trim()}`)
  expect(Math.max(...chunks.map((c) => c.reduce((n, p) => n + p.text.length, 0)))).toBeLessThanOrEqual(2800)
})

test('reads a chatbot reply, in a code block or with curly quotes', () => {
  const body = JSON.stringify({ topics: [{ topic: bio.name, notes: [note], questions: [good, { ...good, quote: 'Invented by the chatbot today.' }] }] })
  for (const reply of [`Here you go!\n\`\`\`json\n${body}\n\`\`\`\nGood luck!`, body.replace(/"/g, '”')]) expect(readPasted(reply, topics)).toMatchObject({ notes: 1, questions: 1, dropped: 1 })
  expect(() => readPasted('no', topics)).toThrow('whole reply')
  expect(() => readPasted(body.replaceAll(quote, 'Something else entirely here.'), topics)).toThrow('Nothing in this reply')
})

test('splits a long file into several messages that contain all of it', () => {
  const sent = messages(topics, 1000).map(promptFor)
  expect(sent).toHaveLength(2)
  expect(sent[0]).toContain(biology.trim())
  expect(sent[1]).toContain(economics.trim())
})
