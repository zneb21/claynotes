import type { Card } from '../data/db'
import { oneLine, sidesOf } from './sides'
import { shuffle } from './text'

export type Tile = { id: string; text: string }
export const PAIRS = 5
export const FEWEST = 3

/** Short cards with no two sides alike, so every tile has exactly one partner. */
export function matchable(cards: Card[]): Card[] {
  const seen = new Set<string>()
  return cards.filter((c) => {
    const front = oneLine(sidesOf(c))
    const sides = [front, c.back].map((s) => s.trim().toLowerCase())
    if (c.pictureId || front.length > 90 || c.back.length > 150 || sides.some((s) => seen.has(s)) || sides[0] === sides[1]) return false
    sides.forEach((s) => seen.add(s))
    return true
  })
}

/** Two columns with the same cards, each in its own order. */
export function deal(cards: Card[], random = Math.random): { left: Tile[]; right: Tile[] } {
  const picked = shuffle(matchable(cards), random).slice(0, PAIRS)
  return {
    left: picked.map((c) => ({ id: c.id, text: oneLine(sidesOf(c)) })),
    right: shuffle(picked, random).map((c) => ({ id: c.id, text: c.back })),
  }
}
