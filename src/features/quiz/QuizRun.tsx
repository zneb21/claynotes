import { useCallback, useEffect, useRef, useState } from 'react'
import { setRun, useRun, type Run } from '../../app/quizStart'
import { go } from '../../app/route'
import { toast } from '../../app/toast'
import { isCorrect } from '../../core/grade/grade'
import type { Question } from '../../data/db'
import { reportQuestion, saveAttempt } from '../../data/study'
import { Dialog } from '../../ui/Dialog'
import { Empty } from '../../ui/Empty'
import { Icon } from '../../ui/Icon'
import { Confetti, Mascot, Piece } from '../../ui/Mascot'
import { isMilestone, quizCheer, streakOf } from '../../core/cheer/cheer'
import { Scratch } from '../../ui/Scratch'
import { Choices } from './Choices'

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function Timer({ endsAt, out }: { endsAt: number; out: () => void }) {
  const [left, setLeft] = useState(() => endsAt - Date.now())
  useEffect(() => {
    const t = setInterval(() => {
      setLeft(endsAt - Date.now())
      if (Date.now() >= endsAt) {
        clearInterval(t)
        out()
      }
    }, 500)
    return () => clearInterval(t)
  }, [endsAt, out])
  return (
    <span className="timer" role="timer">
      <Icon name="clock" />
      {clock(left)}
    </span>
  )
}

async function finish(run: Run) {
  // Cleared first, so a double tap or the timer cannot save the same quiz twice.
  setRun(null)
  const id = await saveAttempt(
    { title: run.title, mode: run.mode, seconds: Math.round((Date.now() - run.startedAt) / 1000) },
    run.questions.map((question, i) => ({ question, given: run.given[i]?.text ?? '', sure: run.given[i]?.sure ?? false })),
  )
  go(`results/${id}`)
}

const nextOf = (run: Run, given: Run['given']) => {
  const next = { ...run, given, at: run.at + 1 }
  if (next.at < run.questions.length) setRun(next)
  else void finish(next)
}

/** Right or wrong for every question answered so far. */
const resultsOf = (run: Run) => run.given.map((g, i) => isCorrect(run.questions[i]!, g.text))

/** How many right answers in a row. It keeps its place when empty, so nothing jumps. */
function Streak({ run }: { run: Run }) {
  const streak = streakOf(resultsOf(run))
  return (
    <span className="streak" data-on={streak > 1 || undefined} role="status">
      {streak > 1 && (
        <span key={streak} className="pop">
          <Piece name="fire" />
          <b>{streak}</b> in a row
        </span>
      )}
    </span>
  )
}

function Practice({ run, q }: { run: Run; q: Question }) {
  const saved = run.given[run.at]
  const [draft, setDraft] = useState('')
  const checked = !!saved
  const picked = saved?.text ?? draft
  const typed = q.type === 'blank' || q.type === 'identify'
  const right = checked && isCorrect(q, picked)
  const next = useRef<HTMLButtonElement>(null)

  const check = (sure: boolean, text = picked) => {
    const given = [...run.given]
    given[run.at] = { text, sure }
    setRun({ ...run, given })
  }
  useEffect(() => {
    if (!checked) return
    next.current?.focus({ preventScroll: true })
    next.current?.closest('.feedback')?.scrollIntoView({ block: 'nearest' })
  }, [checked])

  return (
    <>
      {typed ? (
        <TypedAnswer value={picked} set={setDraft} right={checked ? right : undefined} />
      ) : (
        <Choices choices={run.choices[run.at]!} picked={picked} pick={setDraft} {...(checked && { answer: q.answer })} />
      )}
      {right && isMilestone(streakOf(resultsOf(run))) && <Confetti key={run.at} />}
      <div className={`feedback ${checked ? (right ? 'good' : 'bad') : ''}`} aria-live="polite">
        {!checked ? (
          picked.trim() ? (
            <>
              <p className="sure">How sure are you?</p>
              <button className="go" onClick={() => check(true)}>
                I am sure
              </button>
              <button className="go alt" onClick={() => check(false)}>
                I am guessing
              </button>
            </>
          ) : (
            <>
              <p className="wait">{typed ? 'Type your answer. Small typos are fine.' : 'Choose an answer. You can change it before checking.'}</p>
              <button className="txt" onClick={() => check(false, '')}>
                I do not know
              </button>
            </>
          )
        ) : (
          <>
            <Mascot pose={right ? 'cheer' : 'oops'} />
            <div className="say-so">
              <strong>
                <span className="sr">{right ? 'Correct. ' : 'Not correct. '}</span>
                {quizCheer({ answers: resultsOf(run), sure: saved.sure, skipped: !picked, seed: run.startedAt })}
              </strong>
              <Why q={q} right={right} />
            </div>
            <button className="go" ref={next} onClick={() => nextOf(run, run.given)}>
              {run.at + 1 < run.questions.length ? 'Next' : 'See results'}
            </button>
          </>
        )}
      </div>
    </>
  )
}

function Why({ q, right }: { q: Question; right: boolean }) {
  const [reporting, setReporting] = useState(false)
  return (
    <>
    <p>
      {!right && q.type !== 'choice' && (
        <>
          <b>{q.answer}.</b>{' '}
        </>
      )}
      {q.explanation}
    </p>
    <span className="row">
      <a className="txt" href={`#/file/${q.documentId}/${q.part}`}>
        See it in the file
      </a>
      <button className="txt" onClick={() => setReporting(true)}>
        Bad question?
      </button>
      {reporting && (
        <Dialog title="Stop asking this question?" close={() => setReporting(false)}>
          <p className="lead">It will not appear in new quizzes. This quiz still counts it.</p>
          <span className="actions">
            <button className="go alt" onClick={() => setReporting(false)}>
              Cancel
            </button>
            <button
              className="go"
              onClick={() => {
                void reportQuestion(q.id, 1).then(() => toast('You will not see that question again', () => reportQuestion(q.id, 0)))
                setReporting(false)
              }}
            >
              Stop asking
            </button>
          </span>
        </Dialog>
      )}
    </span>
    </>
  )
}

function TypedAnswer({ value, set, right }: { value: string; set: (v: string) => void; right?: boolean }) {
  return (
    <label className="field typed">
      <span className="sr">Your answer</span>
      <input
        autoFocus
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder="Your answer"
        value={value}
        readOnly={right !== undefined}
        data-mark={right === undefined ? undefined : right ? 'yes' : 'no'}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  )
}

function Exam({ run, q }: { run: Run; q: Question }) {
  const value = run.given[run.at]?.text ?? ''
  const set = (text: string) => {
    const given = Array.from({ length: Math.max(run.given.length, run.at + 1) }, (_, i) => run.given[i] ?? { text: '', sure: false })
    given[run.at] = { text, sure: false }
    setRun({ ...run, given })
  }
  const last = run.at + 1 === run.questions.length
  const left = run.questions.filter((_, i) => !run.given[i]?.text.trim()).length
  return (
    <>
      {q.type === 'blank' || q.type === 'identify' ? <TypedAnswer value={value} set={set} /> : <Choices choices={run.choices[run.at]!} picked={value} pick={set} />}
      <div className="feedback">
        <p className="wait">{last && left ? `${left} not answered yet.` : 'Answers are checked at the end.'}</p>
        {run.at > 0 && (
          <button className="go alt" onClick={() => setRun({ ...run, at: run.at - 1 })}>
            Back
          </button>
        )}
        <button className="go" onClick={() => (last ? void finish(run) : setRun({ ...run, at: run.at + 1 }))}>
          {last ? 'Finish' : value ? 'Next' : 'Skip'}
        </button>
      </div>
    </>
  )
}

export function QuizRun() {
  const run = useRun()
  const [leaving, setLeaving] = useState(false)
  const out = useCallback(() => run && void finish(run), [run])
  if (!run)
    return (
      <Empty pose="read" title="No quiz open" text="Start one from a file, a subject or the Quiz page.">
        <a className="go" href="#/quiz">
          Choose a quiz
        </a>
      </Empty>
    )
  const q = run.questions[run.at]!
  return (
    <section className="quiz">
      <div className="quiz-top">
        <button className="back" onClick={() => setLeaving(true)}>
          <Icon name="close" />
          Stop
        </button>
        {run.mode === 'practice' && <Streak run={run} />}
        {run.endsAt > 0 && <Timer endsAt={run.endsAt} out={out} />}
        <Scratch />
      </div>
      <div className="ask">
        <div className="beads" role="img" aria-label={`Question ${run.at + 1} of ${run.questions.length}`}>
          {run.questions.length <= 20 && run.questions.map((x, i) => <i key={x.id} className={i > run.at ? '' : run.mode === 'exam' || !run.given[i] ? 'on' : isCorrect(x, run.given[i].text) ? 'on yes' : 'on no'} />)}
        </div>
        <p className="kick">
          Question {run.at + 1} of {run.questions.length}
        </p>
        <h1 className={q.prompt.length > 130 ? 'longer' : ''}>
          {q.type === 'truefalse' && 'True or false? '}
          {q.prompt}
        </h1>
      </div>
      {run.mode === 'exam' ? <Exam key={q.id} run={run} q={q} /> : <Practice key={q.id} run={run} q={q} />}
      {leaving && (
        <Dialog title="Stop this quiz?" close={() => setLeaving(false)}>
          <p className="lead">You can carry on later from the Quiz page{run.endsAt > 0 ? ', but the timer keeps running' : ''}.</p>
          <div className="actions">
            <button
              className="txt"
              onClick={() => {
                setRun(null)
                go('quiz')
              }}
            >
              Throw it away
            </button>
            <button className="go alt" onClick={() => setLeaving(false)}>
              Keep going
            </button>
            <button className="go" onClick={() => go('quiz')}>
              Save for later
            </button>
          </div>
        </Dialog>
      )}
    </section>
  )
}
