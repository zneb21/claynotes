import { useLiveQuery } from 'dexie-react-hooks'
import { GOAL_DAYS } from '../../core/grade/progress'
import { percent } from '../../core/grade/grade'
import { getConfidence, getProgress, listAttempts, listMistakes } from '../../data/study'
import { Empty } from '../../ui/Empty'
import { plural } from '../library/labels'
import { TopicList } from './TopicList'

const day = (t: number) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

export function Progress() {
  const data = useLiveQuery(async () => {
    const progress = await getProgress()
    const [attempts, confidence, mistakes] = await Promise.all([listAttempts(), getConfidence(progress), listMistakes(progress)])
    return { ...progress, attempts, confidence, mistakes: mistakes.length }
  })
  if (!data) return <section className="page" role="status" aria-label="Loading progress" />
  const { attempts, topics, confidence: c, mistakes } = data
  if (!attempts.length)
    return (
      <Empty title="Nothing to show yet" text="After your first quiz, this page shows your scores and the topics to work on.">
        <a className="go" href="#/quiz">
          Take a quiz
        </a>
      </Empty>
    )
  const all = [...topics.values()].sort((a, b) => a.mastery - b.mastery)
  const recent = attempts.slice(0, 10).reverse()
  const groups = [
    ['Areas to improve', all.filter((t) => t.state === 'weak')],
    ['Going well', all.filter((t) => t.state === 'good')],
    ['Not enough data yet', all.filter((t) => t.state === 'new')],
  ] as const
  return (
    <section className="page">
      <header className="top">
        <h1>Progress</h1>
      </header>
      <div className="panel">
        <h2>Your last {recent.length === 1 ? 'quiz' : `${recent.length} quizzes`}</h2>
        <ol className="scores">
          {recent.map((a) => {
            const score = percent(a.correct, a.total)
            return (
              <li key={a.id}>
                <a href={`#/results/${a.id}`} aria-label={`${a.title}, ${day(a.createdAt)}: ${score}%`}>
                  <b>{score}%</b>
                  <i style={{ height: `${Math.max(4, score)}%` }} />
                  <span>{day(a.createdAt)}</span>
                </a>
              </li>
            )
          })}
        </ol>
      </div>
      {c.sure.total + c.guess.total >= 5 && (
        <div className="panel">
          <h2>Do you know what you know?</h2>
          <dl className="knows">
            {([['When you felt sure', c.sure], ['When you were guessing', c.guess]] as const).map(
              ([label, x]) =>
                x.total > 0 && (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>
                      <b>{percent(x.right, x.total)}%</b> right, {x.right} of {x.total}
                    </dd>
                  </div>
                ),
            )}
          </dl>
          <p className="hint">
            {c.sure.total >= 5 && percent(c.sure.right, c.sure.total) < 80
              ? 'Some things you feel sure about are not right yet. Those mistakes are the most worth fixing.'
              : 'When you feel sure, you are usually right. Spend your time on the ones you guess.'}
          </p>
        </div>
      )}
      {mistakes > 0 && (
        <div className="panel strip">
          <div>
            <h2>Mistakes</h2>
            <p className="lead">{plural(mistakes, 'question')} to get right on three different days.</p>
          </div>
          <a className="go alt" href="#/mistakes">
            See them
          </a>
        </div>
      )}
      {groups.map(
        ([title, list]) =>
          list.length > 0 && (
            <div className="panel" key={title}>
              <h2>{title}</h2>
              {title === 'Areas to improve' && <p className="hint">Under 75%, with newer answers counting more. Recall a topic on {GOAL_DAYS} different days to finish it.</p>}
              <TopicList topics={list} />
            </div>
          ),
      )}
    </section>
  )
}
