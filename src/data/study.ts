import { bestStreak } from '../core/cheer/cheer'
import type { Draft } from '../core/generate/types'
import { dayOf, GOAL_DAYS, progressByTopic, topicKey } from '../core/grade/progress'
import { confidence, findMistakes, type Mistake } from '../core/grade/mistakes'
import { isCorrect } from '../core/grade/grade'
import { dueCards, nextReview, type RatingValue } from '../core/schedule/schedule'
import { db, fresh, type Answer, type Attempt, type Card, type Cover, type Note, type Question, type Source } from './db'
import { listDocuments } from './documents'

const alive = <T extends { deletedAt: number }>(rows: T[]) => rows.filter((r) => !r.deletedAt)

export const listNotes = async (documentId: string) => alive(await db.notes.where('documentId').equals(documentId).toArray()).sort((a, b) => a.order - b.order)
export const listQuestions = async (documentIds: string[]) => alive(await db.questions.where('documentId').anyOf(documentIds).toArray())

/**
 * Saves what an engine wrote. Anything you edited stays, and so does the history of
 * questions you answered and cards you reviewed. With `topic`, only that one is replaced.
 */
export const saveDraft = (documentId: string, draft: Draft, source: Source, topic?: string) =>
  db.transaction('rw', [db.documents, db.parts, db.notes, db.questions, db.cards, db.answers], async () => {
    const doc = await db.documents.get(documentId)
    if (!doc) return
    const replace = (r: { source: Source; topic: string }) => r.source !== 'you' && (topic === undefined || r.topic === topic)
    const answered = new Set((await db.answers.where('documentId').equals(documentId).toArray()).map((a) => a.questionId))
    const before = (await listNotes(documentId)).filter((n) => n.topic === topic).map((n) => n.order)
    await db.notes.where('documentId').equals(documentId).filter(replace).delete()
    const old = await db.questions.where('documentId').equals(documentId).filter(replace).toArray()
    await db.questions.bulkDelete(old.filter((q) => !answered.has(q.id)).map((q) => q.id))
    await db.questions.bulkUpdate(old.filter((q) => answered.has(q.id)).map((q) => ({ key: q.id, changes: { deletedAt: Date.now(), updatedAt: Date.now() } })))
    await db.cards.where('documentId').equals(documentId).filter((c) => replace(c) && !c.memory.dueAt).delete()

    // A rewritten topic keeps its place among the others.
    const start = topic === undefined ? 0 : before.length ? Math.min(...before) : Math.max(0, ...(await listNotes(documentId)).map((n) => n.order + 1))
    await db.notes.bulkAdd(draft.notes.map((n, i) => ({ ...fresh(), documentId, source, ...n, order: topic === undefined ? n.order : start + i / 1000 })))
    await db.questions.bulkAdd(draft.questions.map((q) => ({ ...fresh(), documentId, source, reported: 0, ...q })))
    const kept = new Set((await db.cards.where('documentId').equals(documentId).toArray()).map((c) => c.front))
    await db.cards.bulkAdd(
      draft.notes
        .filter((n) => n.level < 3 && !kept.has(n.question))
        .map((n) => ({ ...fresh(), documentId, categoryId: doc.categoryId, topic: n.topic, front: n.question, back: n.answer, part: n.part, source, due: 0, memory: {} })),
    )
    if (topic === undefined) {
      await db.parts.where('documentId').equals(documentId).modify((p) => void (p.topic = draft.topics[p.n] ?? ''))
      await db.documents.update(documentId, { overview: draft.overview, engine: source, updatedAt: Date.now() })
    }
  })

type Editable = 'notes' | 'questions' | 'cards'

/** An edited item becomes yours, so a new draft never replaces it. */
export const editItem = <T extends Editable>(table: T, id: string, changes: Partial<T extends 'notes' ? Note : T extends 'questions' ? Question : Card>) =>
  db.table(table).update(id, { ...changes, source: 'you', updatedAt: Date.now() })

export async function deleteItem(table: Editable, id: string) {
  const set = (deletedAt: number) => db.table(table).update(id, { deletedAt, updatedAt: Date.now() })
  await set(Date.now())
  return () => set(0)
}

export const reportQuestion = (id: string, reported: 0 | 1) => db.questions.update(id, { reported, updatedAt: Date.now() })

export const addCard = (card: Pick<Card, 'front' | 'back' | 'documentId' | 'categoryId' | 'topic'>) =>
  db.cards.add({ ...fresh(), ...card, part: 0, source: 'you', due: 0, memory: {} })

/** Makes one card for each covered label. */
export const addPictureCards = (about: { title: string; documentId: string; categoryId: string }, data: string, labels: (Cover & { label: string })[]) =>
  db.transaction('rw', db.pictures, db.cards, async () => {
    const pictureId = await db.pictures.add({ ...fresh(), data, covers: labels.map(({ x, y, w, h }) => ({ x, y, w, h })) })
    await db.cards.bulkAdd(
      labels.map(({ label }, cover) => ({
        ...fresh(),
        documentId: about.documentId,
        categoryId: about.categoryId,
        topic: about.title,
        front: `${about.title}, label ${cover + 1}`,
        back: label,
        part: 0,
        source: 'you' as const,
        due: 0,
        memory: {},
        pictureId,
        cover,
      })),
    )
  })

/** Every topic of a subject in the order it is taught, file by file. */
export async function getTopicMap(categoryId: string) {
  const files = (await listDocuments()).filter((d) => d.categoryId === categoryId).reverse()
  const ids = files.map((d) => d.id)
  const [parts, answers, questions] = await Promise.all([
    db.parts.where('documentId').anyOf(ids).toArray(),
    db.answers.where('documentId').anyOf(ids).toArray(),
    db.questions.where('documentId').anyOf(ids).filter((q) => !q.deletedAt && !q.reported).toArray(),
  ])
  const progress = progressByTopic(answers)
  const asked = Map.groupBy(questions, (q) => topicKey(q.documentId, q.topic))
  return files.map((file) => {
    const own = alive(parts).filter((p) => p.documentId === file.id && p.topic).sort((a, b) => a.n - b.n)
    return {
      file,
      topics: [...new Set(own.map((p) => p.topic))].map((topic) => {
        const key = topicKey(file.id, topic)
        return { key, topic, questions: asked.get(key) ?? [], progress: progress.get(key) }
      }),
    }
  })
}
export type TopicStone = Awaited<ReturnType<typeof getTopicMap>>[number]['topics'][number]

/** Cards from files that still exist. A subject's own cards need no file. */
export async function listCards(scope: { documentId?: string; categoryId?: string } = {}): Promise<Card[]> {
  const cards = scope.documentId !== undefined
    ? await db.cards.where('documentId').equals(scope.documentId).toArray()
    : scope.categoryId !== undefined
      ? await db.cards.where('categoryId').equals(scope.categoryId).toArray()
      : await db.cards.toArray()
  const files = new Set((await listDocuments()).map((d) => d.id))
  const subjects = new Set(alive(await db.categories.toArray()).map((c) => c.id))
  return alive(cards).filter((c) => (c.documentId ? files.has(c.documentId) : subjects.has(c.categoryId))).sort((a, b) => a.createdAt - b.createdAt || a.part - b.part || (a.cover ?? 0) - (b.cover ?? 0))
}

export const listDue = async (scope?: { documentId?: string; categoryId?: string }) => dueCards(await listCards(scope), await db.reviews.toArray())

export async function reviewCard(card: Card, rating: RatingValue) {
  const next = await nextReview(card, rating)
  await db.transaction('rw', db.cards, db.reviews, async () => {
    await db.cards.update(card.id, { ...next, updatedAt: Date.now() })
    await db.reviews.add({ ...fresh(), cardId: card.id, rating })
  })
  return { ...card, ...next }
}

export type Given = { question: Question; given: string; sure: boolean }

/** Skipped questions count as wrong, and are marked so results can show them apart. */
export async function saveAttempt(about: Pick<Attempt, 'title' | 'mode' | 'seconds'>, list: Given[]) {
  const answers: Answer[] = []
  const results: boolean[] = []
  const attempt: Attempt = { ...fresh(), ...about, documentIds: [...new Set(list.map((g) => g.question.documentId))], total: list.length, correct: 0 }
  for (const { question: q, given, sure } of list) {
    const correct = isCorrect(q, given) ? 1 : 0
    attempt.correct += correct
    results.push(!!correct)
    answers.push({ ...fresh(), attemptId: attempt.id, questionId: q.id, documentId: q.documentId, topic: q.topic, given, correct, skipped: given.trim() ? 0 : 1, sure: sure ? 1 : 0 })
  }
  attempt.streak = bestStreak(results)
  await db.transaction('rw', db.attempts, db.answers, db.questions, async () => {
    // New notes can replace a question while its quiz is open. The results still need it.
    const stored = await db.questions.bulkGet(list.map((g) => g.question.id))
    await db.questions.bulkPut(list.filter((_, i) => !stored[i]).map((g) => ({ ...g.question, deletedAt: Date.now() })))
    await db.attempts.add(attempt)
    await db.answers.bulkAdd(answers)
  })
  return attempt.id
}

/** You know what you meant, so a typed answer can be counted as right afterwards. */
export const countAsRight = (answerId: string) =>
  db.transaction('rw', db.attempts, db.answers, async () => {
    const answer = await db.answers.get(answerId)
    const attempt = answer && (await db.attempts.get(answer.attemptId))
    if (!answer || !attempt || answer.correct) return
    const updatedAt = Date.now()
    await db.answers.update(answerId, { correct: 1, updatedAt })
    await db.attempts.update(attempt.id, { correct: attempt.correct + 1, updatedAt })
  })

export async function getAttempt(id: string) {
  const attempt = await db.attempts.get(id)
  if (!attempt) return null
  const answers = await db.answers.where('attemptId').equals(id).toArray()
  const questions = new Map((await db.questions.bulkGet(answers.map((a) => a.questionId))).flatMap((q) => (q ? [[q.id, q] as const] : [])))
  return { attempt, answers, questions }
}

/** Takes back practice scores that came only from these files. Quizzes that include anything else stay. */
export async function forgetAttempts(documentIds: string[], since: number) {
  const now = Date.now()
  await db.attempts
    .where('createdAt')
    .aboveOrEqual(since)
    .filter((a) => !a.deletedAt && a.documentIds.length > 0 && a.documentIds.every((id) => documentIds.includes(id)))
    .modify({ deletedAt: now, updatedAt: now })
}

export const listAttempts = async () => alive(await db.attempts.toArray()).sort((a, b) => b.createdAt - a.createdAt)

type Progress = Awaited<ReturnType<typeof getProgress>>

/** Progress on every topic that still exists. Screens read it once and share it, because it goes through every answer. */
export async function getProgress() {
  const files = new Map((await listDocuments()).map((d) => [d.id, d]))
  const answers = (await db.answers.toArray()).filter((a) => files.has(a.documentId))
  return { files, answers, topics: progressByTopic(answers) }
}

/** Every day you answered a question or reviewed a card. */
export async function listStudyDays({ answers }: Progress) {
  const reviews = await db.reviews.toArray()
  return new Set([...answers, ...reviews].map((x) => dayOf(x.createdAt)))
}

/** Questions to fix, from files you still have. */
export async function listMistakes(progress?: Progress): Promise<(Mistake & { question: Question })[]> {
  const { answers } = progress ?? (await getProgress())
  const found = findMistakes(answers)
  const questions = await db.questions.bulkGet(found.map((m) => m.questionId))
  return found.flatMap((m, i) => (questions[i] && !questions[i].reported ? [{ ...m, question: questions[i] }] : []))
}

/** Exams do not ask how sure you are, so only practice counts here. */
export async function getConfidence(progress: Progress) {
  const practice = new Set((await listAttempts()).filter((a) => a.mode === 'practice').map((a) => a.id))
  return confidence(progress.answers.filter((a) => practice.has(a.attemptId)))
}

/** The numbers shown at the top of a subject. */
export async function getSubjectFacts(categoryId: string) {
  const files = (await listDocuments()).filter((d) => d.categoryId === categoryId)
  const ids = files.map((d) => d.id)
  const [notes, questions, parts, cards, due, answers] = await Promise.all([
    db.notes.where('documentId').anyOf(ids).filter((n) => !n.deletedAt).count(),
    db.questions.where('documentId').anyOf(ids).filter((q) => !q.deletedAt && !q.reported).count(),
    db.parts.where('documentId').anyOf(ids).toArray(),
    listCards({ categoryId }),
    listDue({ categoryId }),
    db.answers.where('documentId').anyOf(ids).toArray(),
  ])
  const topics = new Set(parts.filter((p) => !p.deletedAt && p.topic).map((p) => topicKey(p.documentId, p.topic)))
  const progress = progressByTopic(answers)
  return {
    files: files.length,
    pages: files.reduce((n, d) => n + d.partCount, 0),
    last: Math.max(0, ...files.map((d) => d.createdAt)),
    notes,
    questions,
    cards: cards.length,
    due: due.length,
    answered: answers.length,
    right: answers.filter((a) => a.correct).length,
    topics: topics.size,
    finished: [...topics].filter((t) => (progress.get(t)?.days ?? 0) >= GOAL_DAYS).length,
  }
}
