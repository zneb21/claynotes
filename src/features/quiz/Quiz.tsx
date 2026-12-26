import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { adding } from '../../app/adding'
import { quizScope, startQuiz, useRun } from '../../app/quizStart'
import { topicKey } from '../../core/grade/progress'
import { matching, pickQuestions, type Want } from '../../core/quiz/pick'
import { listCategories } from '../../data/categories'
import type { QuestionType } from '../../data/db'
import { listDocuments } from '../../data/documents'
import { getProgress, listQuestions } from '../../data/study'
import { Empty } from '../../ui/Empty'
import { Piece } from '../../ui/Mascot'
import { Head, Stage } from '../../ui/Stage'
import { plural } from '../library/labels'
import { ScopePicker } from '../library/ScopePicker'

const typeNames: Record<QuestionType, string> = { choice: 'Multiple choice', truefalse: 'True or false', blank: 'Fill in the blank', identify: 'Identification' }
const typePieces: Record<QuestionType, string> = { choice: 'target', truefalse: 'scales', blank: 'pencil', identify: 'lightbulb' }
const levels = { any: 'Mixed', easy: 'Easier', hard: 'Harder' } as const

export function Quiz() {
  const run = useRun()
  const data = useLiveQuery(async () => {
    const files = (await listDocuments()).filter((d) => d.status === 'ready')
    return { files, subjects: await listCategories(), questions: await listQuestions(files.map((f) => f.id)), progress: await getProgress() }
  })
  const [scope, setScope] = useState(quizScope.use())
  const [topics, setTopics] = useState<string[]>([])
  const [types, setTypes] = useState<QuestionType[]>(['choice', 'truefalse', 'blank', 'identify'])
  const [count, setCount] = useState(10)
  const [difficulty, setDifficulty] = useState<Want['difficulty']>('any')
  const [exam, setExam] = useState(false)
  if (!data) return <section className="page" role="status" aria-label="Loading quizzes" />
  const { files, subjects, questions, progress } = data
  if (!questions.length)
    return (
      <Empty pose="read" title="No quizzes yet" text="Add a file and its questions are ready in a few seconds.">
        <button className="go" onClick={() => adding.set({ to: '' })}>
          Add files
        </button>
      </Empty>
    )

  const [kind, id] = scope.split(':')
  const inScope = questions.filter((q) => {
    const file = files.find((f) => f.id === q.documentId)
    return kind === 'file' ? q.documentId === id : kind === 'subject' ? file?.categoryId === id : true
  })
  const title = kind === 'file' ? files.find((f) => f.id === id)?.name : kind === 'subject' ? (id ? subjects.find((s) => s.id === id)?.name : files.some((f) => !f.categoryId) ? 'Unsorted' : undefined) : undefined
  const topicList = kind === 'file' ? [...new Set(inScope.map((q) => q.topic))] : []
  const want = { types, difficulty, topics }
  const most = pickQuestions(inScope, progress.answers, progress.topics, { ...want, count: 999 }, () => 0).length
  const weak = [...progress.topics.values()].filter((t) => t.state === 'weak')
  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item])
  const start = (name: string, w: Want) => startQuiz(name, pickQuestions(questions === inScope ? questions : inScope, progress.answers, progress.topics, w), exam ? 'exam' : 'practice', exam ? w.count : 0)

  // Counted once for every tile, because a library can hold thousands of questions.
  const tally = new Map<string, number>()
  const home = new Map(files.map((f) => [f.id, f.categoryId]))
  for (const q of questions) for (const s of ['', `subject:${home.get(q.documentId) ?? ''}`, `file:${q.documentId}`]) tally.set(s, (tally.get(s) ?? 0) + 1)
  const cover = (next: string) => {
    setScope(next)
    quizScope.set(next)
    setTopics([])
  }
  const asking = Math.min(count, most)

  return (
    <section className="page">
      <Stage pose="read" tone="#cbbdea" title="Quiz" text="Testing yourself is one of the best ways to remember. Pick what to cover and go.">
        {run ? (
          <a className="go" href="#/quiz/run">
            Carry on with {run.title}
          </a>
        ) : (
          weak.length > 0 && (
            <button
              className="go alt"
              onClick={() => startQuiz('Weak areas', pickQuestions(questions, progress.answers, progress.topics, { count: 10, types: ['choice', 'truefalse', 'blank', 'identify'], difficulty: 'any', topics: weak.map((t) => topicKey(t.documentId, t.topic)) }))}
            >
              Drill {plural(weak.length, 'weak area')}
            </button>
          )
        )}
      </Stage>
      <form
        className="setup"
        onSubmit={(e) => {
          e.preventDefault()
          start(title ?? 'Everything', { ...want, count: asking })
        }}
      >
        <div className="panel">
          <Head icon="book-open" title="What to cover" />
          <ScopePicker subjects={subjects} files={files} unit="question" count={(s) => ({ total: tally.get(s) ?? 0 })} choose={{ value: title ? scope : '', set: cover }} />
          {topicList.length > 1 && (
            <fieldset className="topic-pick">
              <legend>Topics</legend>
              <div className="pills">
                {topicList.map((t) => (
                  <label key={t}>
                    <input type="checkbox" checked={topics.includes(topicKey(id!, t))} onChange={() => setTopics(toggle(topics, topicKey(id!, t)))} />
                    {t}
                  </label>
                ))}
              </div>
              <p className="hint">Leave all of them off to cover everything.</p>
            </fieldset>
          )}
        </div>
        <div className="panel how">
          <Head icon="gear" title="How to ask" />
          <fieldset>
            <legend>Question types</legend>
            <div className="types">
              {(Object.keys(typeNames) as QuestionType[]).map((t) => (
                <label key={t}>
                  <input type="checkbox" checked={types.includes(t)} onChange={() => setTypes(toggle(types, t))} />
                  <Piece name={typePieces[t]} />
                  <span>{typeNames[t]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>How many</legend>
            <div className="pills even">
              {[5, 10, 20, 40].map((n) => (
                <label key={n}>
                  <input type="radio" name="count" value={n} checked={count === n} onChange={() => setCount(n)} />
                  {n}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Difficulty</legend>
            <div className="pills even">
              {(Object.keys(levels) as Want['difficulty'][]).map((l) => (
                <label key={l}>
                  <input type="radio" name="difficulty" checked={difficulty === l} onChange={() => setDifficulty(l)} />
                  {levels[l]}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="switch">
            <input type="checkbox" role="switch" checked={exam} onChange={(e) => setExam(e.target.checked)} />
            <span>
              Exam mode
              <small>One minute a question, answers at the end</small>
            </span>
          </label>
          <div className="begin">
            <p role="status">
              {!most ? (
                matching(inScope, want).length ? (
                  'Nothing to ask.'
                ) : (
                  'No questions match. Try more types or topics.'
                )
              ) : (
                <>
                  <b>{title ?? 'Everything'}</b>
                  {plural(asking, 'question')}
                  {most < count ? ', all there are' : ', missed ones first'}
                </>
              )}
            </p>
            <button className="go" disabled={!most}>
              Start quiz
            </button>
          </div>
        </div>
      </form>
    </section>
  )
}
