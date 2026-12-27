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
