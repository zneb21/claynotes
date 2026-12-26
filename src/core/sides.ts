import type { Card } from '../data/db'
import { words } from './text'

/** `term` is false for a card that asks something, such as "Why is it that leaves are green?" */
export type Sides = { term: boolean; front: string; hint: string; back: string }

/** Openings that hold a term, and what the other side then says about it. */
const openings: [RegExp, string][] = [
  [/^what should you remember about (.+)$/i, 'Key fact'],
  [/^ano ang dapat tandaan tungkol sa (.+)$/i, 'Dapat tandaan'],
  [/^what (?:does|do) (.+) do$/i, 'What it does'],
  [/^(?:what (?:is|are)|define|ano ang(?: mga)?|ano ang ibig sabihin ng) (.+)$/i, ''],
]
/** "What is the difference between..." asks for more than a meaning. */
const asks = /^(?:the )?(?:\w+ )?(?:difference|role|purpose|function|reason|relationship|effect|result|name|use|importance)s?\b|\b(?:called|known as|happens?|used for)\b/i
const upper = (s: string) => s[0]!.toUpperCase() + s.slice(1)
/** "Retrieval failure means that a memory..." leaves a "That" the meaning does not need. */
const meaningOf = (text: string) => text.replace(/^that (?=(?:an?|the) )(.)/i, (_, first: string) => first.toUpperCase())

/** What the two sides of a card say: a term and its meaning whenever the card is about one. */
export function sidesOf(card: Pick<Card, 'front' | 'back' | 'pictureId'>): Sides {
  const asked = { term: false, front: card.front, hint: '', back: card.back }
  if (card.pictureId) return asked
  const text = card.front.trim()
  if (!/[?]$/.test(text) && !/^define /i.test(text)) return { ...asked, term: true }
  const line = text.replace(/\s*[?.]$/, '')
  for (const [pattern, hint] of openings) {
    const found = line.match(pattern)?.[1]
    if (!found) continue
    const term = found.replace(/^(?:the|an?) (?=\S)/i, '')
    return asks.test(found) || words(term).length > 6 || !/^[\p{L}\p{N}]/u.test(term) ? asked : { term: true, front: upper(term), hint, back: hint ? card.back : meaningOf(card.back) }
  }
  return asked
}

/** The meaning with the term left out, so that it does not give itself away. */
export function hideTerm(meaning: string, term: string): string {
  const safe = term.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return safe ? meaning.replace(new RegExp(`(?<![\\p{L}\\p{N}])${safe}(?:e?s)?(?![\\p{L}\\p{N}])`, 'giu'), '_____') : meaning
}

/** The term with its hint, for places that show only one line. */
export const oneLine = ({ front, hint }: Sides) => (hint ? `${front} (${hint.toLowerCase()})` : front)
