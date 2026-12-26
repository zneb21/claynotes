import { describe, expect, it } from 'vitest'
import { bestStreak, isMilestone, quizCheer, resultCheer, streakOf } from './cheer'

describe('streaks', () => {
  it('counts back from the last answer', () => {
    expect(streakOf([])).toBe(0)
    expect(streakOf([true, true])).toBe(2)
    expect(streakOf([true, false, true, true, true])).toBe(3)
    expect(streakOf([true, true, false])).toBe(0)
  })
  it('finds the longest run anywhere', () => {
    expect(bestStreak([])).toBe(0)
    expect(bestStreak([true, true, true, false, true])).toBe(3)
  })
  it('marks some lengths as special', () => expect([2, 3, 4, 5].filter(isMilestone)).toEqual([3, 5]))
})

describe('messages', () => {
  const say = (answers: boolean[], more = {}) => quizCheer({ answers, sure: true, skipped: false, seed: 4, ...more })
  it('changes from one answer to the next', () => {
    expect(say([true])).not.toBe(say([true, true]))
    expect(say([false], { sure: false })).not.toBe(say([false, false], { sure: false }))
  })
  it('stays the same when the screen is drawn again', () => expect(say([true, false])).toBe(say([true, false])))
  it('celebrates a streak and a comeback', () => {
    expect(say([true, true, true])).toBe('Three in a row')
    expect(['Back on track', 'That is a comeback', 'Shook it off. Well done', 'And you are back']).toContain(say([false, true]))
  })
  it('has something kind for every score', () => {
    for (const score of [0, 30, 60, 75, 90, 100]) expect(resultCheer(score)).toBeTruthy()
  })
})
