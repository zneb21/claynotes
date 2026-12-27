import type { RawPart } from './types'

const TARGET = 1600

/** Groups paragraphs under their headings, and splits very long stretches so each part stays readable. */
export function splitSections(blocks: { heading: boolean; text: string }[]): RawPart[] {
  const parts: RawPart[] = []
  let current: RawPart = { title: '', text: '' }
  const flush = () => {
    if (current.text || current.title) parts.push(current)
  }
  for (const { heading, text } of blocks) {
    if (heading) {
      // A heading straight after another keeps both, such as a chapter and its first section.
      if (current.title && !current.text) current.title = `${current.title}: ${text}`
      else {
        flush()
        current = { title: text, text: '' }
      }
    } else {
      if (current.text.length + text.length > TARGET && current.text.length > TARGET / 3) {
        flush()
        current = { title: current.title, text: '' }
      }
      current.text += (current.text && '\n') + text
    }
  }
  flush()
  return parts
}

export const looksLikeHeading = (line: string) =>
  line.length < 70 && !/[.,;:!?]$/.test(line) && line.split(' ').length <= 9 && /^[\p{Lu}\p{N}]/u.test(line)

export function readText(text: string): RawPart[] {
  const blocks = text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n|\n(?=#{1,6} )/)
    .flatMap((block) => {
      const [first = '', ...rest] = block.trim().split('\n')
      const marked = first.match(/^#{1,6}\s+(.+)/)?.[1]
      const heading = marked ?? (looksLikeHeading(first.trim()) ? first.trim() : '')
      const body = (heading ? rest : [first, ...rest]).map((l) => l.trim()).filter(Boolean).join('\n')
      return [...(heading ? [{ heading: true, text: heading }] : []), ...(body ? [{ heading: false, text: body }] : [])]
    })
  return splitSections(blocks)
}

/** Turns recognised text into a page, with a title when the first line looks like one. */
export function pageFrom(text: string): RawPart {
  const blocks = text
    .split(/\n\s*\n/)
    .map((b) => b.replace(/(\p{L})-\n(\p{Ll})/gu, '$1$2').replace(/\s*\n\s*(?!- )/g, ' ').trim())
    .filter(Boolean)
  const [first = '', ...rest] = blocks
  if (first.startsWith('# ')) return { title: first.slice(2), text: rest.join('\n') }
  return rest.length && looksLikeHeading(first) ? { title: first, text: rest.join('\n') } : { title: '', text: blocks.join('\n') }
}
