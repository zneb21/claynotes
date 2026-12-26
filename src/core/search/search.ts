export type Entry = { kind: 'file' | 'note' | 'card' | 'text'; title: string; text: string; where: string; link: string; plain: string }
export type Hit = Entry & { snippet: string }

export const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

const order = { file: 3, note: 2, card: 1, text: 0 }
const AROUND = 70

function snippet(text: string, terms: string[]) {
  const at = Math.max(0, Math.min(...terms.map((t) => plain(text).indexOf(t)).filter((i) => i >= 0)))
  if (!Number.isFinite(at) || text.length < AROUND * 3) return text
  const from = at < AROUND ? 0 : text.lastIndexOf(' ', at - AROUND / 2) + 1
  const end = text.indexOf(' ', from + AROUND * 2.5)
  return `${from ? '…' : ''}${text.slice(from, end < 0 ? undefined : end)}${end < 0 ? '' : '…'}`
}

/** Finds entries that contain every word typed. Whole phrases and titles come first. */
export function search(entries: Entry[], query: string, limit = 40): Hit[] {
  const phrase = plain(query).trim().replace(/\s+/g, ' ')
  const terms = phrase.split(' ').filter(Boolean)
  if (!terms.length || phrase.length < 2) return []
  const found: { entry: Entry; score: number }[] = []
  for (const entry of entries) {
    if (!terms.every((t) => entry.plain.includes(t))) continue
    const title = plain(entry.title)
    const starts = new RegExp(`(^|[^\\p{L}\\p{N}])${terms[0]!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u').test(entry.plain)
    found.push({ entry, score: (entry.plain.includes(phrase) ? 8 : 0) + (title.includes(phrase) ? 4 : 0) + (starts ? 4 : 0) + order[entry.kind] })
  }
  return found
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ entry }) => ({ ...entry, snippet: snippet(entry.text, terms) }))
}
