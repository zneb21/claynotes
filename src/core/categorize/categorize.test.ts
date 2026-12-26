import { expect, test } from 'vitest'
import { biology, computing, economics } from '../../../tests/fixtures'
import { categorize } from './categorize'

const empty = (id: string, name: string) => ({ id, name, texts: [] })

test('matches a subject by name even before it has files', () => {
  const subjects = [empty('b', 'Biology'), empty('e', 'Economics')]
  expect(categorize(biology, subjects).id).toBe('b')
  expect(categorize(economics, subjects).id).toBe('e')
})

test('suggests a new name when nothing fits', () => {
  expect(categorize(computing, [empty('b', 'Biology')])).toEqual({ id: '', suggestion: 'Computer Science' })
})

test('leaves unclear text unsorted instead of guessing', () => {
  expect(categorize('Remember to bring a pencil on Monday.', [empty('b', 'Biology')])).toEqual({ id: '', suggestion: '' })
})

test('learns from files you placed yourself', () => {
  const mine = { id: 'm', name: 'Block 3', texts: ['Knitting patterns use purl and knit stitches with wool yarn on needles.'] }
  expect(categorize('Wool yarn and needles: how to purl a stitch and knit a scarf.', [mine, empty('b', 'Biology')]).id).toBe('m')
})

test('a file name can say the subject, but only when the text agrees', () => {
  expect(categorize('Statistics week 1\nThe mean of a sample.', []).suggestion).toBe('Statistics')
  expect(categorize('Art of war\nBring a pencil on Monday.', []).suggestion).toBe('')
})
