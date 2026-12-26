import { expect, test } from 'vitest'
import { hideTerm, oneLine, sidesOf } from './sides'

const front = (text: string) => sidesOf({ front: text, back: 'b' })

test('a question about a term becomes the term', () => {
  expect(front('What is encoding?')).toMatchObject({ term: true, front: 'Encoding', hint: '' })
  expect(front('What is the forgetting curve?').front).toBe('Forgetting curve')
  expect(front('What are stomata?').front).toBe('Stomata')
  expect(front('Ano ang potosintesis?').front).toBe('Potosintesis')
  expect(front('What is DNA?').front).toBe('DNA')
  expect(front('Mitochondrion')).toMatchObject({ term: true, front: 'Mitochondrion' })
})

test('two cards about one term can be told apart', () => {
  expect(oneLine(front('What does the scheduler do?'))).toBe('Scheduler (what it does)')
  expect(oneLine(front('What should you remember about sleep?'))).toBe('Sleep (key fact)')
  expect(front('Ano ang dapat tandaan tungkol sa tulog?')).toMatchObject({ front: 'Tulog', hint: 'Dapat tandaan' })
})

test('a meaning does not start with a spare word', () => {
  expect(sidesOf({ front: 'What is retrieval failure?', back: 'That a memory cannot be reached.' }).back).toBe('A memory cannot be reached.')
  expect(sidesOf({ front: 'What is x?', back: 'That which floats.' }).back).toBe('That which floats.')
})

test('a real question stays a question', () => {
  for (const q of ['Why is it that leaves are green?', 'What happens when demand rises?', 'What is the difference between a vein and an artery?', 'What is the main role of chlorophyll?'])
    expect(front(q)).toMatchObject({ term: false, front: q })
  expect(sidesOf({ front: 'What is a cell?', back: 'b', pictureId: 'p' }).term).toBe(false)
})

test('the meaning does not give the term away', () => {
  expect(hideTerm('Sleep protects memories. Losing sleep is bad.', 'Sleep')).toBe('_____ protects memories. Losing _____ is bad.')
  expect(hideTerm('Asleep people dream.', 'Sleep')).toBe('Asleep people dream.')
})
