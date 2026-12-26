import { expect, test } from 'vitest'
import { atNight, readyColors, textOn } from './palette'

test('any subject colour becomes a deep one at night, with pale text on it', () => {
  const chosen = [...readyColors.map((c) => c.value).filter((v) => v.startsWith('#')), '#ffffff', '#000000', '#ffff00', '#00ff00', '#0000ff', '#ff0000']
  for (const hex of chosen) {
    expect(atNight(hex)).toMatch(/^#[0-9a-f]{6}$/)
    expect(textOn(atNight(hex)), hex).toBe('#fff')
  }
})
