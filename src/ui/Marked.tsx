/** Text with its key terms highlighted. */
export function Marked({ text, terms }: { text: string; terms: string[] }) {
  if (!terms.length) return text
  const safe = [...terms].sort((a, b) => b.length - a.length).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  return text.split(new RegExp(`(?<![\\p{L}\\p{N}])(${safe.join('|')})(?![\\p{L}\\p{N}])`, 'giu')).map((piece, i) => (i % 2 ? <mark key={i}>{piece}</mark> : piece))
}
