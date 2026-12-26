import { expect, test } from 'vitest'
import { parseRoute } from './route'

test('reads screens and ids from the address', () => {
  expect(parseRoute('#/library/abc')).toEqual({ screen: 'library', id: 'abc' })
  expect(parseRoute('#/guide/3')).toEqual({ screen: 'guide', id: '3' })
  expect(parseRoute('#/quiz')).toEqual({ screen: 'quiz' })
})

test('opens Today for empty or unknown addresses', () => {
  expect(parseRoute('')).toEqual({ screen: 'today' })
  expect(parseRoute('#/nope/1')).toEqual({ screen: 'today' })
})
