import type { Card } from '../data/db'
import { oneLine, sidesOf } from './sides'

const cell = (text: string) =>
  text.trim().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\r?\n/g, '<br>').replace(/\t/g, ' ')
const tag = (text: string) => text.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')

/** A text file that Anki can import: term, definition and topic, already pointed at the right deck. */
export function toAnki(cards: Card[], deck: string): string {
  const name = deck.replace(/[\r\n\t]+|::/g, ' ').trim()
  const rows = cards.filter((c) => !c.pictureId).map((c) => [cell(oneLine(sidesOf(c))), cell(c.back), tag(c.topic)].join('\t'))
  return ['#separator:tab', '#html:true', '#notetype:Basic', `#deck:${name}`, '#tags column:3', ...rows, ''].join('\n')
}
