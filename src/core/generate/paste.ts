import { z } from 'zod'
import { acceptNotes, acceptQuestions, readJson, type TopicParts } from './model'
import type { DraftItem, DraftNote } from './types'

/** What most free chatbots accept in one message, with room for the instructions. */
const MAX_CHARS = 24_000

/** Splits a long file into messages, keeping each topic whole where possible. */
export function messages(topics: TopicParts[], max = MAX_CHARS): TopicParts[][] {
  const out: TopicParts[][] = []
  let size = Infinity
  for (const t of topics) {
    const length = t.parts.reduce((n, p) => n + p.text.length, 0)
    if (size + length > max) {
      out.push([])
      size = 0
    }
    out.at(-1)!.push(t)
    size += length
  }
  return out
}

export const promptFor = (topics: TopicParts[]) => `Make study notes and quiz questions from the material at the end of this message. Use only facts from the material, and write in the same language.

Reply with only one JSON code block in exactly this shape:
{"topics":[{"topic":"...","notes":[{"question":"...","answer":"...","quote":"...","terms":["..."]}],"questions":[{"question":"...","correct":"...","wrong":["...","...","..."],"quote":"..."}]}]}

Rules:
- Use each topic heading below exactly as written, once each.
- For each topic write 4 to 8 notes and 5 to 10 questions. Put the most important notes first.
- "quote" is one sentence copied word for word from that topic. It must support the answer.
- A note is a short question with a one or two sentence answer. "terms" lists up to 3 key words from the answer.
- Each question has one correct answer and three different wrong answers that are believable but clearly false, all of similar length.
- Every question must make sense without seeing the material.

Material:
${topics.map((t) => `\n## ${t.name}\n${t.parts.map((p) => p.text.trim()).join('\n\n')}`).join('\n')}
`

const reply = z.object({ topics: z.array(z.object({ topic: z.string(), notes: z.array(z.unknown()).default([]), questions: z.array(z.unknown()).default([]) })).min(1) })

export type Pasted = { topics: { topic: string; notes: DraftNote[]; questions: DraftItem[] }[]; notes: number; questions: number; dropped: number }

/** Reads a chatbot's reply. Anything that does not match the file is left out and counted. */
export function readPasted(pasted: string, topics: TopicParts[]): Pasted {
  // Phones and some chatbots turn straight quotes into curly ones, which are not valid JSON.
  const parsed = reply.safeParse(readJson(pasted) ?? readJson(pasted.replace(/[“”]/g, '"')))
  if (!parsed.success) throw new Error('This does not look like the whole reply. Copy everything the chatbot wrote, from the first { to the last }.')
  const out: Pasted = { topics: [], notes: 0, questions: 0, dropped: 0 }
  for (const given of parsed.data.topics) {
    const same = (t: TopicParts) => t.name.trim().toLowerCase() === given.topic.trim().replace(/^#+\s*/, '').toLowerCase()
    const topic = topics.find(same) ?? (topics.length === 1 ? topics[0] : undefined)
    if (!topic) {
      out.dropped += given.notes.length + given.questions.length
      continue
    }
    const notes = acceptNotes(given.notes, topic.parts, topic.name)
    const questions = acceptQuestions(given.questions, topic.parts, topic.name)
    out.topics.push({ topic: topic.name, notes, questions })
    out.notes += notes.length
    out.questions += questions.length
    out.dropped += given.notes.length + given.questions.length - notes.length - questions.length
  }
  if (!out.notes && !out.questions) throw new Error('Nothing in this reply matches the file. Check that it came from the prompt for this file.')
  return out
}
