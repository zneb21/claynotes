import { seeded, shuffle } from '../text'
import { checkQuestion, normalize, type DraftQuestion } from './checks'
import type { Draft, DraftItem, DraftNote, SourcePart } from './types'

/** Sends one request to a model and returns its raw reply. */
export type Ask = (system: string, user: string, schema: object, maxTokens?: number) => Promise<string>
export type TopicParts = { name: string; parts: SourcePart[] }

const MAX_CHARS = 2800
const text = (maxLength: number) => ({ type: 'string', maxLength })
const object = (properties: Record<string, object>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })
const list = (items: object, n: number) => ({ type: 'array', items, minItems: n, maxItems: n })

const noteShape = object({ quote: text(300), question: text(160), answer: text(360), terms: { type: 'array', items: text(40), maxItems: 3 } })
const questionShape = object({ quote: text(300), question: text(240), correct: text(160), wrong: list(text(160), 3) })

const notesPrompt = (n: number) => `You write study notes from a passage. Each note is a question a student should be able to answer, with its answer.
Write ${n} notes, each about a different main idea. Use the same language as the passage. Reply with JSON only.
For each note:
- "quote": one sentence copied word for word from the passage that supports the answer
- "question": a short question that makes sense without seeing the passage
- "answer": one or two plain sentences in your own words, using only facts from the passage
- "terms": up to 3 key words that appear in your answer`

const questionsPrompt = (n: number) => `You write multiple-choice questions that help a student review a passage.
Write ${n} questions, each about a different fact in the passage. Use the same language as the passage. Reply with JSON only.
For each question:
- "quote": one sentence copied word for word from the passage that proves the answer
- "question": a clear question that makes sense without seeing the passage
- "correct": the short correct answer
- "wrong": 3 different short answers that are believable but clearly false`

const solvePrompt = `Answer each multiple-choice question using only the passage. Reply with JSON only.
For each question give the letter of the correct choice. Give "X" if no choice is correct or if more than one is correct.`

/** Reads JSON even when a model or chatbot wraps it in other text. */
export function readJson(reply: string): unknown {
  const body = reply.replace(/<think>[\s\S]*?<\/think>/, '')
  const start = body.search(/[[{]/)
  const end = Math.max(body.lastIndexOf('}'), body.lastIndexOf(']'))
  if (start < 0 || end < start) return null
  try {
    return JSON.parse(body.slice(start, end + 1))
  } catch {
    return null
  }
}

const field = (value: unknown, name: string): unknown[] => {
  const found = (value as Record<string, unknown> | null)?.[name]
  return Array.isArray(found) ? found : []
}

/** Joins short pages and splits long ones, so each piece is as much as a small model handles well. */
export function chunk(parts: SourcePart[], max = MAX_CHARS): SourcePart[][] {
  const pieces = parts.flatMap((p) => {
    const out: SourcePart[] = []
    let rest = p.text.trim()
    while (rest.length > max) {
      const window = rest.slice(0, max)
      const cut = Math.max(window.lastIndexOf('\n'), window.lastIndexOf('. ') + 1)
      const at = cut > max / 2 ? cut : max
      out.push({ ...p, text: rest.slice(0, at).trim() })
      rest = rest.slice(at).trim()
    }
    return rest ? [...out, { ...p, text: rest }] : out
  })
  const chunks: SourcePart[][] = []
  let size = Infinity
  for (const p of pieces) {
    if (size + p.text.length > max) {
      chunks.push([])
      size = 0
    }
    chunks.at(-1)!.push(p)
    size += p.text.length
  }
  return chunks
}

const aboutPassage = /\b(the|this) (passage|text|excerpt|author|document)\b|\baccording to\b/i
/** The page a quote was copied from, or 0 if it was not. */
const pageOf = (quote: string, parts: SourcePart[]) => {
  const q = ` ${normalize(quote)} `
  if (q.trim().split(' ').length < 3) return 0
  return (parts.find((p) => ` ${normalize(p.text)} `.includes(q)) ?? (` ${normalize(parts.map((p) => p.text).join(' '))} `.includes(q) ? parts[0] : undefined))?.n ?? 0
}

/** Keeps only notes backed by a sentence that really is in the file. */
export function acceptNotes(raw: unknown[], parts: SourcePart[], topic: string): DraftNote[] {
  const seen = new Set<string>()
  return raw.flatMap((value, i) => {
    const { question, answer, quote, terms } = (value ?? {}) as Record<string, unknown>
    if (typeof question !== 'string' || typeof answer !== 'string' || typeof quote !== 'string') return []
    const part = pageOf(quote, parts)
    const key = normalize(question)
    if (!part || !key || !answer.trim() || aboutPassage.test(question) || seen.has(key)) return []
    seen.add(key)
    const marked = (Array.isArray(terms) ? terms : []).filter((t): t is string => typeof t === 'string' && !!t.trim() && t.length < 41 && answer.toLowerCase().includes(t.toLowerCase()))
    return [{ topic, question: question.trim(), answer: answer.trim(), terms: marked.slice(0, 3), part, level: i < 2 ? 1 : i < 4 ? 2 : 3, order: i }] as DraftNote[]
  })
}

/** Keeps only questions that pass every check code can make. */
export function acceptQuestions(raw: unknown[], parts: SourcePart[], topic: string): DraftItem[] {
  const all = parts.map((p) => p.text).join(' ')
  const seen = new Set<string>()
  return raw.flatMap((value) => {
    if (checkQuestion(value, all)) return []
    const q = value as DraftQuestion
    const key = normalize(q.question)
    const answer = normalize(q.correct)
    if (seen.has(key) || aboutPassage.test(q.question) || (answer.length > 3 && ` ${key} `.includes(` ${answer} `))) return []
    seen.add(key)
    const quote = q.quote.trim()
    return [{ topic, type: 'choice', prompt: q.question.trim(), answer: q.correct.trim(), accept: [], wrong: q.wrong.map((w) => w.trim()), explanation: quote, quote, part: pageOf(quote, parts), difficulty: 2 } satisfies DraftItem]
  })
}

/** The model answers its own questions without seeing the key. Those it gets wrong are too doubtful to keep. */
async function solve(ask: Ask, passage: string, items: DraftItem[]): Promise<DraftItem[]> {
  if (!items.length) return items
  const random = seeded(items.map((i) => i.prompt).join())
  const orders = items.map((i) => shuffle([i.answer, ...i.wrong], random))
  const listed = items.map((q, i) => `${i + 1}. ${q.prompt}\n${orders[i]!.map((c, j) => `${'ABCD'[j]}) ${c}`).join('\n')}`).join('\n\n')
  const reply = readJson(await ask(solvePrompt, `Passage:\n${passage}\n\nQuestions:\n${listed}`, object({ answers: list({ type: 'string', enum: ['A', 'B', 'C', 'D', 'X'] }, items.length) }), 200))
  const answers = field(reply, 'answers')
  if (answers.length !== items.length) return items
  return items.filter((q, i) => orders[i]!['ABCD'.indexOf(String(answers[i]))] === q.answer)
}

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, Math.round(n)))

/** Fills any gaps with what the rules engine wrote, so a topic is never left without notes or questions. */
export function withRules(topic: string, notes: DraftNote[], questions: DraftItem[], rules: Draft): Draft {
  const own = <T extends { topic: string }>(items: T[]) => items.filter((i) => i.topic === topic)
  return {
    overview: '',
    topics: {},
    notes: notes.length > 1 ? notes.map((n, order) => ({ ...n, order })) : own(rules.notes),
    questions: [...questions, ...own(rules.questions).filter((q) => q.type !== 'choice' || questions.length < 2)],
  }
}

export async function writeTopic(ask: Ask, topic: TopicParts, rules: Draft, onChunk: (done: number, total: number) => void = () => undefined): Promise<Draft> {
  const notes: DraftNote[] = []
  const questions: DraftItem[] = []
  const chunks = chunk(topic.parts)
  for (const [i, parts] of chunks.entries()) {
    onChunk(i, chunks.length)
    const passage = parts.map((p) => p.text).join('\n\n')
    if (passage.length < 200) continue
    const wantNotes = clamp(passage.length / 350, 3, 6)
    const wantQuestions = clamp(passage.length / 250, 3, 6)
    const user = `Passage:\n${passage}`
    notes.push(...acceptNotes(field(readJson(await ask(notesPrompt(wantNotes), user, object({ notes: list(noteShape, wantNotes) }))), 'notes'), parts, topic.name))
    let good: DraftItem[] = []
    // One retry when more than half were thrown away.
    for (let attempt = 0; attempt < 2 && good.length < wantQuestions / 2; attempt++) {
      const raw = field(readJson(await ask(questionsPrompt(wantQuestions), user, object({ questions: list(questionShape, wantQuestions) }))), 'questions')
      const checked = acceptQuestions(raw, parts, topic.name).filter((q) => !good.some((g) => normalize(g.prompt) === normalize(q.prompt)))
      good = [...good, ...(await solve(ask, passage, checked))]
    }
    questions.push(...good)
  }
  return withRules(topic.name, notes, questions, rules)
}

export async function writeOverview(ask: Ask, notes: DraftNote[]): Promise<string> {
  const facts = notes.filter((n) => n.level === 1).map((n) => `- ${n.answer}`).join('\n').slice(0, 2500)
  const reply = readJson(await ask('Write two plain sentences that tell a student what this material covers. Use only these facts, and the same language. Reply with JSON only.', facts, object({ overview: text(360) }), 260))
  const overview = (reply as { overview?: unknown } | null)?.overview
  return typeof overview === 'string' ? overview.trim() : ''
}

/** Picks one of the subjects, or none. */
export async function chooseSubject(ask: Ask, about: string, subjects: string[]): Promise<string> {
  const reply = readJson(await ask('Decide which school subject a file belongs to. Answer "None" unless it clearly fits one of them. Reply with JSON only.', `File: ${about}\n\nSubjects: ${subjects.join(', ')}`, object({ subject: { type: 'string', enum: [...subjects, 'None'] } }), 60))
  const subject = (reply as { subject?: unknown } | null)?.subject
  return typeof subject === 'string' && subjects.includes(subject) ? subject : ''
}
