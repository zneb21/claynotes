import { expect, test } from 'vitest'
import type { Card } from '../data/db'
import { toAnki } from './anki'
import { deal, matchable, PAIRS } from './match'

const card = (front: string, back: string, more: Partial<Card> = {}) => ({ id: front, front, back, topic: 'Cell parts', ...more }) as Card

test('a matching game never holds two tiles that read the same', () => {
  const cards = [card('A', '1'), card('B', '1'), card('a ', '2'), card('C', '3'), card('D', 'd'), card('E', 'x'.repeat(200)), card('P', 'label', { pictureId: 'p' })]
  expect(matchable(cards).map((c) => c.front)).toEqual(['A', 'C'])
})

test('both columns hold the same cards', () => {
  const { left, right } = deal(Array.from({ length: 12 }, (_, i) => card(`front ${i}`, `back ${i}`)))
  expect(left).toHaveLength(PAIRS)
  expect(right.map((t) => t.id).sort()).toEqual(left.map((t) => t.id).sort())
})

test('Anki gets one safe line for each card', () => {
  const lines = toAnki([card('What is <b>?', 'Line one\nline\ttwo & "more"'), card('x', 'y', { pictureId: 'p' })], 'Bio::1').trim().split('\n')
  expect(lines).toContain('#deck:Bio 1')
  expect(lines.filter((l) => !l.startsWith('#'))).toEqual(['What is &lt;b&gt;?\tLine one<br>line two &amp; &quot;more&quot;\tCell-parts'])
})
