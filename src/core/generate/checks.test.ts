import { describe, expect, it } from 'vitest'
import { checkQuestion, parseQuestions } from './checks'

const source = 'The mitochondria release energy from glucose. Plant cells also have a cell wall.'
const good = {
  question: 'What releases energy from glucose?',
  correct: 'Mitochondria',
  wrong: ['Nucleus', 'Cell wall', 'Vacuole'],
  quote: 'The mitochondria release energy from glucose.',
}

describe('checkQuestion', () => {
  it('accepts a supported question', () => {
    expect(checkQuestion(good, source)).toBeNull()
  })
  it('ignores case, spacing and punctuation in quotes', () => {
    expect(checkQuestion({ ...good, quote: 'the MITOCHONDRIA  release energy' }, source)).toBeNull()
  })
  it('rejects an invented quote', () => {
    expect(checkQuestion({ ...good, quote: 'The nucleus stores energy.' }, source)).toBe(
      'quote-not-in-source',
    )
  })
  it('rejects quotes that only match part of a word or are too short', () => {
    expect(checkQuestion({ ...good, quote: 'release energy from gluc' }, source)).toBe(
      'quote-not-in-source',
    )
    expect(checkQuestion({ ...good, quote: 'energy' }, source)).toBe('quote-not-in-source')
  })
  it('rejects repeated choices', () => {
    expect(checkQuestion({ ...good, wrong: ['mitochondria ', 'A', 'B'] }, source)).toBe(
      'duplicate-choices',
    )
  })
  it('keeps symbol-only choices distinct', () => {
    expect(checkQuestion({ ...good, correct: '+', wrong: ['-', '×', '÷'] }, source)).toBeNull()
  })
  it('rejects missing fields and wrong choice counts', () => {
    expect(checkQuestion(null, source)).toBe('bad-format')
    expect(checkQuestion({ ...good, wrong: ['One'] }, source)).toBe('bad-format')
    expect(checkQuestion({ ...good, question: ' ' }, source)).toBe('empty-text')
  })
})

describe('parseQuestions', () => {
  it('reads both supported shapes', () => {
    expect(parseQuestions('[1]')).toEqual([1])
    expect(parseQuestions('{"questions":[1,2]}')).toEqual([1, 2])
  })
  it('skips a leading think block', () => {
    expect(parseQuestions('<think>\n\n</think>\n\n{"questions":[1]}')).toEqual([1])
  })
  it('returns nothing for other shapes and throws on broken JSON', () => {
    expect(parseQuestions('null')).toEqual([])
    expect(() => parseQuestions('{"questions":[')).toThrow()
  })
})
