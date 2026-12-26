export interface DraftQuestion {
  question: string
  correct: string
  wrong: string[]
  quote: string
}

export type CheckFailure =
  | 'bad-format'
  | 'empty-text'
  | 'duplicate-choices'
  | 'quote-not-in-source'

export function normalize(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** The same file is checked again for every question, so its folded text is kept until another one comes. */
let last = { source: '', folded: '' }
function foldedSource(source: string) {
  if (source !== last.source) last = { source, folded: ` ${normalize(source)} ` }
  return last.folded
}

function isDraft(value: unknown): value is DraftQuestion {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return (
    typeof v.question === 'string' &&
    typeof v.correct === 'string' &&
    typeof v.quote === 'string' &&
    Array.isArray(v.wrong) &&
    v.wrong.length === 3 &&
    v.wrong.every((w) => typeof w === 'string')
  )
}

/** Returns null when the question passes. It cannot tell whether the answer is actually true. */
export function checkQuestion(value: unknown, source: string): CheckFailure | null {
  if (!isDraft(value)) return 'bad-format'
  // Symbols such as "+" and "-" can be the whole answer, so only whitespace is stripped here.
  const choices = [value.correct, ...value.wrong].map((c) =>
    c.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase(),
  )
  const quote = normalize(value.quote)
  if (!value.question.trim() || !quote || choices.some((c) => !c)) return 'empty-text'
  if (new Set(choices).size !== choices.length) return 'duplicate-choices'
  if (quote.split(' ').length < 3 || !foldedSource(source).includes(` ${quote} `)) {
    return 'quote-not-in-source'
  }
  return null
}

/**
 * Accepts either a bare array or `{ "questions": [...] }`. Throws on invalid JSON.
 * Some models put a `<think>` block first, even an empty one with thinking turned off.
 */
export function parseQuestions(json: string): unknown[] {
  const parsed: unknown = JSON.parse(json.replace(/^\s*<think>[\s\S]*?<\/think>/, ''))
  if (Array.isArray(parsed)) return parsed
  const list = (parsed as { questions?: unknown } | null)?.questions
  return Array.isArray(list) ? list : []
}
