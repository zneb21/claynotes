import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { startQuiz } from '../../app/quizStart'
import { saveFile } from '../../app/saveFile'
import { toast } from '../../app/toast'
import { calendar } from '../../core/plan/plan'
import { dayOf, topicKey } from '../../core/grade/progress'
import { pickQuestions } from '../../core/quiz/pick'
import type { Exam } from '../../data/db'
import { deleteExam, listExamPlans, saveExam, type ExamPlan } from '../../data/exams'
import { getProgress, listQuestions } from '../../data/study'
import { Dialog } from '../../ui/Dialog'
import { Head } from '../../ui/Stage'
import { plural } from './labels'

const longDay = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
export const countdown = (days: number) => (days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`)

/** Starts a quiz on what the plan gives you for today. */
export async function studyToday(p: ExamPlan) {
  const { files, answers, topics } = await getProgress()
  const own = (await listQuestions([...files.keys()])).filter((q) => p.keys.includes(topicKey(q.documentId, q.topic)))
  startQuiz(`${p.subject}: ${p.exam.name}`, pickQuestions(own, answers, topics, { count: Math.min(20, Math.max(5, p.today.length * 5)), types: ['choice', 'truefalse', 'blank', 'identify'], difficulty: 'any', topics: p.keys }))
}

function ExamDialog({ subjectId, exam, close }: { subjectId: string; exam?: Exam; close: () => void }) {
  const [name, setName] = useState(exam?.name ?? '')
  const [date, setDate] = useState(exam?.date ?? '')
  const [today] = useState(() => dayOf(Date.now()))
  return (
    <Dialog title={exam ? 'Edit exam' : 'New exam'} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void saveExam(subjectId, { ...(exam && { id: exam.id }), name: name.trim(), date }).then(close)
        }}
      >
        <label className="field">
          Name
          <input autoFocus value={name} maxLength={60} placeholder="Midterm" autoComplete="off" onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          Date
          <input type="date" value={date} min={today} onChange={(e) => setDate(e.target.value)} />
        </label>
        <div className="actions">
          {exam && (
            <button
              type="button"
              className="txt"
              onClick={() => {
                void deleteExam(exam.id).then((undo) => toast(`Deleted ${exam.name}`, undo))
                close()
              }}
            >
              Delete exam
            </button>
          )}
          <button type="button" className="go alt" onClick={close}>
            Cancel
          </button>
          <button className="go" disabled={!name.trim() || !date}>
            Save
          </button>
        </div>
      </form>
    </Dialog>
  )
}

export function Exams({ subjectId }: { subjectId: string }) {
  const plans = useLiveQuery(async () => (await listExamPlans()).filter((p) => p.exam.categoryId === subjectId), [subjectId])
  const [editing, setEditing] = useState<Exam | 'new'>()
  return (
    <div className="panel">
      <div className="panel-top">
        <Head icon="graduation-cap" title="Exams" />
        <button className="txt" onClick={() => setEditing('new')}>
          Add an exam
        </button>
      </div>
      {plans?.length === 0 && <p className="lead">Add a date and Claynotes spreads your topics over the days before it.</p>}
      {plans?.map((p) => (
        <div className="exam" key={p.exam.id}>
          <h3>
            {p.exam.name}, {countdown(p.daysLeft)}
          </h3>
          <p>
            {p.total ? `${p.finished} of ${plural(p.total, 'topic')} finished.` : 'Add files to this subject to get a study plan.'}{' '}
            {p.total > 0 && (p.today.length ? `Today: ${p.today.join(', ')}.` : p.finished === p.total ? 'Everything is ready.' : 'Nothing left for today.')}
          </p>
          <div className="row">
            {p.today.length > 0 && (
              <button className="go" onClick={() => void studyToday(p)}>
                Study today's topics
              </button>
            )}
            <button className="txt" onClick={() => void saveFile(new Blob([calendar(p.exam, p.subject, p.plan)], { type: 'text/calendar' }), `${p.subject} ${p.exam.name}.ics`)}>
              Add to calendar
            </button>
            <button className="txt" aria-label={`Edit ${p.exam.name}`} onClick={() => setEditing(p.exam)}>
              Edit
            </button>
          </div>
          {p.plan.length > 1 && (
            <details>
              <summary>See the whole plan</summary>
              <ol className="plan">
                {p.plan.map((d) => (
                  <li key={d.date}>
                    <b>{longDay(d.date)}</b>
                    {d.topics.join(', ')}
                  </li>
                ))}
              </ol>
            </details>
          )}
        </div>
      ))}
      {editing && <ExamDialog subjectId={subjectId} {...(editing !== 'new' && { exam: editing })} close={() => setEditing(undefined)} />}
    </div>
  )
}
