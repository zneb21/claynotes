import { expect, test } from 'vitest'
import { joinSegments, written } from './recording'
import { pageFrom } from './sections'

test('joins stretches of speech into parts that start on a sentence', () => {
  const segments = Array.from({ length: 12 }, (_, i) => ({ n: i + 1, seconds: i * 25, text: i === 3 ? '[Music]' : i === 4 ? 'this carries on' : `Point ${i}.` }))
  const parts = joinSegments(segments)
  expect(parts.map((p) => p.seconds)).toEqual([0, 150, 275])
  expect(parts[0]!.text).toBe('Point 0. Point 1. Point 2. This carries on Point 5.')
})

test('speech reads like writing', () => {
  expect(written('Okay, so um, plants need the the light. You know, uh, water moves up, right? That that is true.')).toBe('Plants need the light. Water moves up. That that is true.')
})

test('rebuilds a scanned page with its title and split words', () => {
  expect(pageFrom('The water cycle\n\nHeat from the sun causes evapo-\nration of water.\nIt rises.')).toEqual({ title: 'The water cycle', text: 'Heat from the sun causes evaporation of water. It rises.' })
  expect(pageFrom('')).toEqual({ title: '', text: '' })
})
