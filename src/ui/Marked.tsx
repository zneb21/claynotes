/** Text with its key terms highlighted. `part` also marks the start or middle of a word, as search does. */
export function Marked({ text, terms, part }: { text: string; terms: string[]; part?: boolean }) {
  if (!terms.length) return text
  const safe = [...terms].sort((a, b) => b.length - a.length).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const pattern = part ? `(${safe.join('|')})` : `(?<![\\p{L}\\p{N}])(${safe.join('|')})(?![\\p{L}\\p{N}])`
  return text.split(new RegExp(pattern, 'giu')).map((piece, i) => (i % 2 ? <mark key={i}>{piece}</mark> : piece))
}
