import { useLiveQuery } from 'dexie-react-hooks'
import { startQuiz } from '../../app/quizStart'
import { FIX_DAYS } from '../../core/grade/mistakes'
import { listMistakes } from '../../data/study'
import { Empty } from '../../ui/Empty'
import { Icon } from '../../ui/Icon'
import { Stage } from '../../ui/Stage'
import { plural } from '../library/labels'

export function Mistakes() {
  const list = useLiveQuery(listMistakes)
  if (!list) return <section className="page" role="status" aria-label="Loading mistakes" />
  if (!list.length)
    return (
      <Empty pose="cheer" title="No mistakes to fix" text="Questions you miss are kept here until you get them right on three different days.">
        <a className="go" href="#/quiz">
          Take a quiz
        </a>
      </Empty>
    )
  const ready = list.filter((m) => !m.doneToday)
  return (
    <section className="page">
      <a className="back" href="#/today">
        <Icon name="back" />
        Today
      </a>
      <Stage
        pose="oops"
        tone="sand"
        title="Mistakes"
        text={ready.length ? `A question leaves this list after right answers on ${FIX_DAYS} different days.` : `You did all of today's. Come back tomorrow to keep working on ${plural(list.length, 'question')}.`}
      >
        {ready.length > 0 && (
          <button className="go" onClick={() => startQuiz('Mistakes', ready.slice(0, 20).map((m) => m.question))}>
            Practise {Math.min(20, ready.length)}
          </button>
        )}
      </Stage>
      <div className="panel">
        <ul className="missed">
          {list.map((m) => (
            <li key={m.questionId}>
              <b>
                {m.question.type === 'truefalse' && 'True or false? '}
                {m.question.prompt}
              </b>
              <span className="tags">
                <span>{m.topic}</span>
                {m.sure && <span>You felt sure</span>}
                {m.daysRight > 0 && <span className="okay">Right on {plural(m.daysRight, 'day')}</span>}
              </span>
              <span className="missed-actions">
                <a className="txt" href={`#/file/${m.documentId}/${m.question.part}`}>
                  See it in the file
                </a>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
