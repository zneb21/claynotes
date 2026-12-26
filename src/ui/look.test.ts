import { expect, test } from 'vitest'
import { readyColors, textOn, toHex } from './palette'
import { findPictures, pictures, pieceUrl } from './pictures'

const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

test('words stay readable on any colour', () => {
  for (let n = 0; n < 0xffffff; n += 4099) {
    const hex = `#${n.toString(16).padStart(6, '0')}`
    const l = light(hex)
    expect(textOn(hex) === '#000' ? (l + 0.05) / 0.05 : 1.05 / (l + 0.05)).toBeGreaterThanOrEqual(4.5)
  }
  for (const c of readyColors) expect(toHex(c.value)).toMatch(/^#[0-9a-f]{6}$/)
})

test('every picture exists once and can be found by name', () => {
  const all = Object.values(pictures).flat()
  expect(new Set(all.map((p) => p.name)).size).toBe(all.length)
  for (const p of all) {
    if (!['plant', 'coins', 'computer', 'papers'].includes(p.name)) expect(pieceUrl(p.name), p.name).toBeTruthy()
    expect(findPictures(p.label)).toContain(p)
  }
  expect(findPictures('nursing').map((p) => p.name)).toContain('syringe')
  expect(findPictures('zzz')).toEqual([])
})
