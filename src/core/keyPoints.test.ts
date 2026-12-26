import { expect, test } from 'vitest'
import { sample } from '../sample/sample'
import { readText } from './ingest/sections'
import { keyPoints, readable } from './keyPoints'

const part = (title: string) => sample.files.flatMap((f) => readText(f.text)).find((p) => p.title === title)!.text

test('pulls out short points and names them when the file does', () => {
  expect(keyPoints(part('Retrieval practice'))).toEqual([
    { term: 'Retrieval practice', text: 'Pulling information out of memory instead of putting it in again' },
    { term: 'Testing effect', text: 'Answering a question from memory strengthens that memory' },
    { term: '', text: 'Rereading feels easier, but the feeling of ease is misleading' },
    { term: '', text: 'Checking the correct answer right after each attempt is important' },
  ])
})

test('keeps conditions, and leaves out sentences that make no sense alone', () => {
  const points = keyPoints('Demand falls if the price rises. It does this quickly. Plants close their stomata when water is short, because this saves moisture.')
  expect(points.map((p) => p.text)).toEqual(['Demand falls if the price rises', 'Plants close their stomata when water is short'])
})

test('has nothing to add to a list or a single line', () => {
  expect(keyPoints('Leaves\nRoots\nStems')).toEqual([])
  expect(keyPoints('Roots take in water from the soil.')).toEqual([])
})

test('the full text loses no words', () => {
  for (const { text } of sample.files.flatMap((f) => readText(f.text))) expect(readable(text).pieces.join(' ')).toBe(text)
  expect(readable('Leaves\nRoots\nStems')).toEqual({ list: true, pieces: ['Leaves', 'Roots', 'Stems'] })
})
