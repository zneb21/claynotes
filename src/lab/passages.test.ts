import { expect, it } from 'vitest'
import { splitText } from './passages'

it('splits long text without losing words', () => {
  const text = Array.from({ length: 300 }, (_, i) => `Sentence number ${i} ends here.`).join(' ')
  const parts = splitText(text, 1000)
  expect(parts.every((p) => p.length <= 1000)).toBe(true)
  expect(parts.join(' ')).toBe(text)
})

it('handles empty text and text with no breaks', () => {
  expect(splitText('  ')).toEqual([])
  expect(splitText('x'.repeat(2500), 1000).map((p) => p.length)).toEqual([1000, 1000, 500])
})
