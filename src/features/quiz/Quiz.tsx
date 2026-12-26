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
import { plural } from '../library/labels'

const typeNames: Record<QuestionType, string> = { choice: 'Multiple choice', truefalse: 'True or false', blank: 'Fill in the blank', identify: 'Identification' }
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
      <Empty title="No quizzes yet" text="Add a file and its questions are ready in a few seconds.">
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
  const title = kind === 'file' ? files.find((f) => f.id === id)?.name : kind === 'subject' ? subjects.find((s) => s.id === id)?.name : undefined
  const topicList = kind === 'file' ? [...new Set(inScope.map((q) => q.topic))] : []
  const want = { types, difficulty, topics }
  const most = pickQuestions(inScope, progress.answers, progress.topics, { ...want, count: 999 }, () => 0).length
  const weak = [...progress.topics.values()].filter((t) => t.state === 'weak')
  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item])
  const start = (name: string, w: Want) => startQuiz(name, pickQuestions(questions === inScope ? questions : inScope, progress.answers, progress.topics, w), exam ? 'exam' : 'practice', exam ? w.count : 0)

  return (
    <section className="page">
      <header className="top">
        <h1>Quiz</h1>
      </header>
      {run && (
        <div className="panel strip">
          <div>
            <h2>{run.title}</h2>
            <p className="lead">
              Question {run.at + 1} of {run.questions.length}
            </p>
          </div>
          <a className="go" href="#/quiz/run">
            Carry on
          </a>
        </div>
      )}
      {weak.length > 0 && (
        <div className="panel strip">
          <div>
            <h2>Weak areas</h2>
            <p className="lead">{weak.slice(0, 3).map((t) => t.topic).join(', ')}</p>
          </div>
          <button
            className="go alt"
            onClick={() => startQuiz('Weak areas', pickQuestions(questions, progress.answers, progress.topics, { count: 10, types: ['choice', 'truefalse', 'blank', 'identify'], difficulty: 'any', topics: weak.map((t) => topicKey(t.documentId, t.topic)) }))}
          >
            Drill these
          </button>
        </div>
      )}
      <form
        className="panel setup"
        onSubmit={(e) => {
          e.preventDefault()
          start(title ?? 'Everything', { ...want, count: Math.min(count, most) })
        }}
      >
        <label className="field">
          What to cover
          <select
            value={title ? scope : ''}
            onChange={(e) => {
              setScope(e.target.value)
              quizScope.set(e.target.value)
              setTopics([])
            }}
          >
            <option value="">Everything</option>
            {[...subjects, { id: '', name: 'Unsorted' }].map((s) => {
              const own = files.filter((f) => f.categoryId === s.id && questions.some((q) => q.documentId === f.id))
              return (
                own.length > 0 && (
                  <optgroup key={s.id} label={s.name}>
                    {s.id && <option value={`subject:${s.id}`}>All of {s.name}</option>}
                    {own.map((f) => (
                      <option key={f.id} value={`file:${f.id}`}>
                        {f.name}
                      </option>
                    ))}
                  </optgroup>
                )
              )
            })}
          </select>
        </label>
        {topicList.length > 1 && (
          <fieldset>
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
        <fieldset>
          <legend>Question types</legend>
          <div className="pills">
            {(Object.keys(typeNames) as QuestionType[]).map((t) => (
              <label key={t}>
                <input type="checkbox" checked={types.includes(t)} onChange={() => setTypes(toggle(types, t))} />
                {typeNames[t]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="setup-row">
          <fieldset>
            <legend>How many</legend>
            <div className="pills">
              {[5, 10, 20, 40].map((n) => (
                <label key={n}>
                  <input type="radio" name="count" checked={count === n} onChange={() => setCount(n)} />
                  {n}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Difficulty</legend>
            <div className="pills">
              {(Object.keys(levels) as Want['difficulty'][]).map((l) => (
                <label key={l}>
                  <input type="radio" name="difficulty" checked={difficulty === l} onChange={() => setDifficulty(l)} />
                  {levels[l]}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <label className="switch">
          <input type="checkbox" role="switch" checked={exam} onChange={(e) => setExam(e.target.checked)} />
          Exam mode: a timer, one minute a question, and answers at the end
        </label>
        <div className="row">
          <button className="go" disabled={!most}>
            Start quiz
          </button>
          <p className="hint" role="status">
            {!most
              ? matching(inScope, want).length
                ? 'Nothing to ask.'
                : 'No questions match. Try more types or topics.'
              : most < count
                ? `${plural(most, 'question')} available with these choices.`
                : 'Questions you missed come first.'}
          </p>
        </div>
      </form>
    </section>
  )
}
