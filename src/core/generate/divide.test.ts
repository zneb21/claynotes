import { expect, test } from 'vitest'
import { biology, computing, economics } from '../../../tests/fixtures'
import { divide } from './divide'
import { findTopics, writeWithRules } from './rules'

const plain = (text: string) => text.replace(/\s+/g, ' ')

test('text without headings is cut where its subject changes', () => {
  const all = [biology, economics, computing].map(plain)
  // One long recording, cut every so often without a thought for what is being said.
  const pieces = all.join(' ').match(/.{1,900}(?:[.] |$)/g)!.map((text, i) => ({ n: i + 1, title: '', text: text.trim() }))
  const cut = divide(pieces)
  for (const [i, start] of [economics, computing].map((t) => plain(t).slice(0, 40)).entries()) {
    const before = cut.findIndex((p) => p.text.includes(start))
    expect(cut[before]!.title, `subject ${i + 2}`).not.toBe(cut[0]!.title)
  }
  expect(new Set(findTopics(pieces).map((t) => t.name)).size).toBeGreaterThan(2)
})

test('a speaker who names the next topic names it for the notes', () => {
  const say = (name: string, text: string) => `${name} ${plain(text).slice(0, 700).replace(/[^.]*$/, '')}`
  const parts = [{ n: 1, title: '', text: say("Today let's talk about leaves.", biology) }, { n: 2, title: '', text: say("Now let's move on to the price of goods.", economics) }]
  expect(findTopics(parts).map((t) => t.name)).toEqual(['Leaves', 'Price of goods'])
  expect(JSON.stringify(writeWithRules(parts).notes)).not.toMatch(/let's/i)
})

test('short slides keep their own titles', () => {
  const parts = [
    { n: 1, title: 'Wind Power', text: '- A turbine is a machine that turns wind into electricity\n- It costs little to run' },
    { n: 2, title: 'Solar Power', text: '- A solar panel is a device that turns light into electricity\n- It costs little to run' },
  ]
  expect(findTopics(parts).map((t) => t.name)).toEqual(['Wind Power', 'Solar Power'])
})

test('no question is asked twice in one file, also not by different topics', () => {
  const parts = [
    { n: 1, title: 'Spacing', text: 'A session is a period of planned study. Every session should end with a short test of the main ideas. Spaced practice spreads one long session over several days of the week.' },
    { n: 2, title: 'Mixing', text: 'Mixed practice puts different kinds of problems into one session. The session feels harder, but the results on a later test improve. Blocked practice finishes one kind of problem first.' },
    ...[biology, economics, computing].map((text, i) => ({ n: i + 3, title: `Lesson ${i + 1}`, text })),
  ]
  const asked = writeWithRules(parts).notes.map((n) => n.question)
  expect(asked.length).toBeGreaterThan(10)
  expect(asked.filter((q, i) => asked.indexOf(q) !== i)).toEqual([])
})
