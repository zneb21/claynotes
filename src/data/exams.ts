import { planExam, daysUntil, type StudyDay } from '../core/plan/plan'
import { dayOf, topicKey } from '../core/grade/progress'
import { listCategories } from './categories'
import { db, fresh, type Exam } from './db'
import { listDocuments } from './documents'
import { getProgress } from './study'

export const listExams = async () => (await db.exams.toArray()).filter((e) => !e.deletedAt).sort((a, b) => a.date.localeCompare(b.date))

export const saveExam = (categoryId: string, { id, name, date }: { id?: string; name: string; date: string }) =>
  id ? db.exams.update(id, { name, date, updatedAt: Date.now() }) : db.exams.add({ ...fresh(), categoryId, name, date })

export async function deleteExam(id: string) {
  const set = (deletedAt: number) => db.exams.update(id, { deletedAt, updatedAt: Date.now() })
  await set(Date.now())
  return () => set(0)
}

export type ExamPlan = { exam: Exam; subject: string; daysLeft: number; plan: StudyDay[]; total: number; finished: number; today: string[]; keys: string[] }

/** Upcoming exams with what is left to study for each, soonest first. */
export async function listExamPlans(progress?: Awaited<ReturnType<typeof getProgress>>): Promise<ExamPlan[]> {
  const today = dayOf(Date.now())
  const [exams, subjects, files, { topics }] = await Promise.all([listExams(), listCategories(), listDocuments(), progress ?? getProgress()])
  const out: ExamPlan[] = []
  for (const exam of exams) {
    const subject = subjects.find((s) => s.id === exam.categoryId)
    const daysLeft = daysUntil(exam.date, today)
    if (!subject || daysLeft < 0) continue
    const own = files.filter((f) => f.categoryId === subject.id && f.status === 'ready').map((f) => f.id)
    // In the order they are taught, so an exam nobody has studied for yet starts at the beginning.
    const questions = (await db.questions.where('documentId').anyOf(own).toArray())
      .filter((q) => !q.deletedAt)
      .sort((a, b) => own.indexOf(a.documentId) - own.indexOf(b.documentId) || a.part - b.part)
    const pairs = new Map(questions.map((q) => [topicKey(q.documentId, q.topic), q.topic]))
    const all = [...pairs].map(([key, name]) => ({ key, name, days: topics.get(key)?.days ?? 0, mastery: topics.get(key)?.mastery ?? 0, last: topics.get(key)?.last ?? 0 }))
    const left = all.filter((t) => t.days < 3).sort((a, b) => a.mastery - b.mastery)
    const plan = planExam(exam.date, left, today)
    // A topic already recalled today does not need doing again until tomorrow.
    const now = (plan[0]?.date === today ? plan[0].topics : []).filter((n) => left.some((t) => t.name === n && dayOf(t.last) !== today))
    out.push({ exam, subject: subject.name, daysLeft, plan, total: all.length, finished: all.length - left.length, today: now, keys: left.filter((t) => now.includes(t.name)).map((t) => t.key) })
  }
  return out
}
