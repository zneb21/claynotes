import { useLiveQuery } from 'dexie-react-hooks'
import { startQuiz } from '../../app/quizStart'
import { percent } from '../../core/grade/grade'
import { topicKey } from '../../core/grade/progress'
import type { Answer, Question } from '../../data/db'
import { countAsRight, getAttempt, getProgress, listAttempts } from '../../data/study'
import { Icon } from '../../ui/Icon'
import { Empty } from '../../ui/Empty'
import { Confetti, Mascot, Piece } from '../../ui/Mascot'
import { Head, Ring } from '../../ui/Stage'
import { resultCheer } from '../../core/cheer/cheer'
import { clock } from '../library/labels'
import { TopicList } from '../progress/TopicList'

function Missed({ answer: a, question: q }: { answer: Answer; question: Question }) {
  const typed = q.type === 'blank' || q.type === 'identify'
  return (
    <li>
      <b>{q.prompt}</b>
      <span className="versus">
        <span className="was">
          <Icon name="close" />
          {a.skipped ? 'Skipped' : <s>{a.given}</s>}
        </span>
        <span className="is">
          <Icon name="check" />
          {q.answer}
        </span>
      </span>
      <span className="missed-actions">
        <a className="txt" href={`#/file/${q.documentId}/${q.part}`}>
          See it in the file
        </a>
        {typed && !a.skipped && (
          <button className="txt" onClick={() => void countAsRight(a.id)}>
            I was right
          </button>
        )}
      </span>
    </li>
  )
}

export function Results({ id }: { id: string }) {
  const data = useLiveQuery(async () => {
    const result = await getAttempt(id)
    if (!result) return null
    const before = (await listAttempts()).find((a) => a.createdAt < result.attempt.createdAt && a.title === result.attempt.title)
    return { ...result, before, progress: await getProgress() }
  }, [id])
  if (data === undefined) return <section className="page" role="status" aria-label="Loading results" />
  if (!data)
    return (
      <Empty title="Results not found" text="They may be on another device.">
        <a className="go" href="#/quiz">
          Take a quiz
        </a>
      </Empty>
    )
  const { attempt, answers, questions, before, progress } = data
  const score = percent(attempt.correct, attempt.total)
  const last = before && percent(before.correct, before.total)
  const skipped = answers.filter((a) => a.skipped).length
  const missed = answers.filter((a) => !a.correct).flatMap((a) => (questions.has(a.questionId) ? [{ answer: a, question: questions.get(a.questionId)! }] : []))
  // The surest mistakes are listed first because they are the most useful to fix.
  missed.sort((x, y) => y.answer.sure - x.answer.sure || x.answer.skipped - y.answer.skipped)
  const here = new Set(answers.map((a) => topicKey(a.documentId, a.topic)))
  const topics = [...progress.topics.values()].filter((t) => here.has(topicKey(t.documentId, t.topic)))
  const pick = (state: string) => topics.filter((t) => t.state === state).sort((a, b) => a.mastery - b.mastery)
  const [weak, good, fresh] = [pick('weak'), pick('good'), pick('new')]
  return (
    <section className="board results">
      {score >= 70 && <Confetti n={26} />}
      <div className="hero sand">
        <div className="say">
          <p className="kick">{attempt.title}</p>
          <h1>
            {attempt.correct} of {attempt.total}
          </h1>
          <p>
            <b className="well">{resultCheer(score)}.</b> {score}% right{last === undefined ? '' : score > last ? `, up from ${last}% last time` : score < last ? `, down from ${last}% last time` : ', the same as last time'}.{skipped ? ` ${skipped} skipped.` : ''}
          </p>
          {missed.length ? (
            <button className="go" onClick={() => startQuiz(attempt.title, missed.map((m) => m.question))}>
              Practise {missed.length === 1 ? 'the one' : `the ${missed.length}`} you missed
            </button>
          ) : (
            <a className="go" href="#/today">
              Done
            </a>
          )}
        </div>
        <Mascot pose={score >= 50 ? 'cheer' : 'read'} />
      </div>
      <ul className="tallies">
        <li>
          <Ring value={score} />
          <span>right</span>
        </li>
        {!!attempt.streak && (
          <li>
            <Piece name="fire" />
            <b>{attempt.streak}</b>
            <span>best streak</span>
          </li>
        )}
        <li>
          <Piece name="target" />
          <b>{clock(attempt.seconds)}</b>
          <span>time spent</span>
        </li>
      </ul>
      <div className="panel first">
        <Head icon="target" title="Areas to improve" />
        {weak.length ? (
          <>
            <TopicList topics={weak} />
            <a className="txt" href={`#/print/file:${[...new Set(weak.map((t) => t.documentId))].join(',')}`}>
              Print a reviewer
            </a>
          </>
        ) : <p className="lead">{fresh.length && !good.length ? 'Not enough answers yet. A topic needs 3 before it is judged.' : 'Nothing under 75% right now.'}</p>}
        {good.length > 0 && (
          <>
            <h2 className="sub">Going well</h2>
            <TopicList topics={good} />
          </>
        )}
        {fresh.length > 0 && (
          <>
            <h2 className="sub">Not enough data yet</h2>
            <TopicList topics={fresh} />
          </>
        )}
      </div>
      <div className="panel subs">
        <Head icon={missed.length ? 'first-aid-kit' : 'trophy'} title={missed.length ? 'What you missed' : 'Every answer was right'} />
        {!missed.length && <p className="lead">Try these again on another day. Getting them right on three different days makes them last.</p>}
        {missed.some((m) => m.answer.sure) && <p className="hint">The ones you felt sure about are first. They are the most worth fixing.</p>}
        <ul className="missed">
          {missed.map((m) => (
            <Missed key={m.answer.id} {...m} />
          ))}
        </ul>
      </div>
    </section>
  )
}
