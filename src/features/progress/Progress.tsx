import { useLiveQuery } from 'dexie-react-hooks'
import { GOAL_DAYS, studyWeek } from '../../core/grade/progress'
import { percent } from '../../core/grade/grade'
import { getConfidence, getProgress, listAttempts, listMistakes, listStudyDays } from '../../data/study'
import { Empty } from '../../ui/Empty'
import { Mascot, Piece } from '../../ui/Mascot'
import { Head, Ring, Stage } from '../../ui/Stage'
import { plural } from '../library/labels'
import { TopicList } from './TopicList'

const day = (t: number) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
const SHOWN = 10

export function Progress() {
  const data = useLiveQuery(async () => {
    const progress = await getProgress()
    const [attempts, confidence, mistakes, days] = await Promise.all([listAttempts(), getConfidence(progress), listMistakes(progress), listStudyDays(progress)])
    return { ...progress, attempts, confidence, mistakes: mistakes.length, run: studyWeek(days).run }
  })
  if (!data) return <section className="page" role="status" aria-label="Loading progress" />
  const { attempts, topics, confidence: c, mistakes, answers, run } = data
  if (!attempts.length)
    return (
      <Empty pose="read" title="Nothing to show yet" text="After your first quiz, this page shows your scores and the topics to work on.">
        <a className="go" href="#/quiz">
          Take a quiz
        </a>
      </Empty>
    )
  const all = [...topics.values()].sort((a, b) => a.mastery - b.mastery)
  const recent = attempts.slice(0, SHOWN).reverse()
  const finished = all.filter((t) => t.days >= GOAL_DAYS).length
  const overall = percent(answers.filter((a) => a.correct).length, answers.length)
  const groups = [
    ['Areas to improve', 'target', all.filter((t) => t.state === 'weak')],
    ['Going well', 'trophy', all.filter((t) => t.state === 'good')],
    ['Not enough data yet', 'leaf', all.filter((t) => t.state === 'new')],
  ] as const
  return (
    <section className="page">
      <Stage pose="cheer" tone="sand" title="Progress" text={`${plural(answers.length, 'answer')} so far. ${finished ? `${plural(finished, 'topic')} finished.` : 'Every one of them counts.'}`} />
      <ul className="tallies">
        <li>
          <Ring value={overall} />
          <span>right overall</span>
        </li>
        <li>
          <Piece name="fire" />
          <b>{run}</b>
          <span>{run === 1 ? 'study day' : 'study days in a row'}</span>
        </li>
        <li>
          <Piece name="medal" />
          <b>
            {finished}/{all.length}
          </b>
          <span>topics finished</span>
        </li>
        <li>
          <Piece name="trophy" />
          <b>{Math.max(...attempts.map((a) => percent(a.correct, a.total)))}%</b>
          <span>best quiz</span>
        </li>
      </ul>
      <div className="cols">
        <div className="panel">
          <Head icon="chart-bar" title={recent.length === 1 ? 'Your last quiz' : `Your last ${recent.length} quizzes`} />
          <ol className="scores">
            {recent.map((a) => {
              const score = percent(a.correct, a.total)
              return (
                <li key={a.id}>
                  <a href={`#/results/${a.id}`} aria-label={`${a.title}, ${day(a.createdAt)}: ${score}%`}>
                    <span className="bar">
                      <i style={{ height: `${Math.max(8, score)}%` }} />
                    </span>
                    <b>{score}%</b>
                    <span>{day(a.createdAt)}</span>
                  </a>
                </li>
              )
            })}
            {/* Empty places show how the chart fills up. */}
            {Array.from({ length: Math.max(0, 6 - recent.length) }, (_, i) => (
              <li key={i} aria-hidden="true">
                <span className="bar" />
              </li>
            ))}
          </ol>
          {recent.length === 1 && <p className="hint">Take another quiz to see how you change.</p>}
        </div>
        {c.sure.total + c.guess.total >= 5 && (
          <div className="panel">
            <Head icon="brain" title="Do you know what you know?" />
            <dl className="knows">
              {(
                [
                  ['When you felt sure', c.sure],
                  ['When you were guessing', c.guess],
                ] as const
              ).map(
                ([label, x]) =>
                  x.total > 0 && (
                    <div key={label}>
                      <dd>
                        <Ring value={percent(x.right, x.total)} />
                      </dd>
                      <dt>
                        <b>{label}</b>
                        {x.right} of {x.total} right
                      </dt>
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
          <div className="panel fix">
            <Mascot pose="oops" />
            <div>
              <h2>Mistakes</h2>
              <p className="lead">{plural(mistakes, 'question')} to get right on three different days.</p>
              <a className="go alt" href="#/mistakes">
                See them
              </a>
            </div>
          </div>
        )}
        {groups.map(
          ([title, icon, list]) =>
            list.length > 0 && (
              <div className="panel" key={title}>
                <Head icon={icon} title={title} />
                {title === 'Areas to improve' && <p className="hint">Under 75%, with newer answers counting more. Recall a topic on {GOAL_DAYS} different days to finish it.</p>}
                <TopicList topics={list} />
              </div>
            ),
        )}
      </div>
    </section>
  )
}
