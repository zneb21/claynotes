import { useLiveQuery } from 'dexie-react-hooks'
import { adding } from '../../app/adding'
import { backupLater, lastBackup } from '../../app/prefs'
import { useOffline, type Offline } from '../../app/offline'
import { trySample } from '../../app/sample'
import { useRun } from '../../app/quizStart'
import { studyWeek } from '../../core/grade/progress'
import { listCategories } from '../../data/categories'
import { listExamPlans } from '../../data/exams'
import { getProgress, listDue, listMistakes, listStudyDays } from '../../data/study'
import { HeroArt } from '../../ui/Art'
import { Icon } from '../../ui/Icon'
import { Mascot, Piece } from '../../ui/Mascot'
import { Head } from '../../ui/Stage'
import { startTimer, useTimer } from '../../app/timer'
import { countdown, studyToday } from '../library/Exams'
import { plural } from '../library/labels'
import { GridLoading, SubjectGrid } from '../library/SubjectGrid'
import { startTour } from '../tour/control'
import { TopicList } from '../progress/TopicList'

const status: Record<Offline, [string, string]> = {
  saving: ['Saving for offline', 'Keep the app open for a moment.'],
  ready: ['Ready offline', 'Everything you add stays on this device.'],
  failed: ['Needs internet', 'This browser could not save the app. Try opening it in Safari or Chrome.'],
}

const WEEK = 7 * 86_400_000
const letter = (time: number) => new Date(time).toLocaleDateString(undefined, { weekday: 'narrow' })

export function Today() {
  const subjects = useLiveQuery(listCategories)
  const backedUp = lastBackup.use()
  const later = backupLater.use()
  const data = useLiveQuery(async () => {
    const progress = await getProgress()
    const [due, mistakes, exams, days] = await Promise.all([listDue(), listMistakes(progress), listExamPlans(progress), listStudyDays(progress)])
    const { files, topics } = progress
    return { now: Date.now(), files: [...files.values()], due, topics: [...topics.values()], mistakes: mistakes.filter((m) => !m.doneToday).length, exam: exams[0], ...studyWeek(days) }
  })
  const run = useRun()
  const timer = useTimer()
  const exam = data?.exam
  const [title, detail] = status[useOffline()]
  const files = data?.files ?? []
  const due = data?.due.length ?? 0
  const unfinished = data?.topics.filter((t) => t.state === 'weak' || t.days < 3).sort((a, b) => a.mastery - b.mastery || a.last - b.last).slice(0, 3) ?? []
  // The only copy is on this device, so a week of unsaved work earns a reminder.
  const since = Math.max(backedUp, Math.min(...files.map((f) => f.createdAt)))
  const remind = !!data && files.length > 0 && data.now - since > WEEK && data.now > later
  /** Nothing has been answered yet, so there is nothing to work on. */
  const fresh = data?.topics.length === 0
  const minutes = Math.max(1, Math.round((due * 20) / 60))
  const days = data?.run ?? 0
  return (
    <>
      {remind && (
        <div className="panel strip remind">
          <p>{backedUp ? 'Your last backup is over a week old.' : 'Your files are only on this device.'} Save a backup so nothing is lost.</p>
          <span className="row">
            <button className="txt" onClick={() => backupLater.set(Date.now() + WEEK)}>
              Later
            </button>
            <a className="go" href="#/settings">
              Back up
            </a>
          </span>
        </div>
      )}
      <section className="board">
        <div className="hero" aria-busy={!data}>
          <div className="say">
            {!data ? null : due ? (
              <>
                <p className="kick">Ready to review</p>
                <h1>{plural(due, 'card').replace(' ', ' ')} to go</h1>
                <p>About {plural(minutes, 'minute')} for all of them. Pick a subject, or mix everything.</p>
                <a className="go" href="#/cards">
                  Start reviewing
                </a>
              </>
            ) : files.length ? (
              <>
                <p className="kick">Cards are done for now</p>
                <h1>All caught up</h1>
                <p>A short quiz is the best use of any extra time.</p>
                <a className="go" href="#/quiz">
                  Take a quiz
                </a>
              </>
            ) : (
              <>
                <p className="kick">Welcome to Claynotes</p>
                <h1>Start with a file</h1>
                <p>Add a lecture, slides or notes. It never leaves this device.</p>
                <div className="pair">
                  <button className="go" onClick={() => adding.set({ to: '' })}>
                    Add files
                  </button>
                  <button className="txt" onClick={() => void trySample()}>
                    Try a sample
                  </button>
                </div>
              </>
            )}
          </div>
          <HeroArt busy={due > 0} />
        </div>
        <div className="ink">
          <div className="ink-top">
            <div>
              <p className="kick">Study days</p>
              <p className="big">{days ? `${plural(days, 'day')} in a row` : 'Start today'}</p>
            </div>
            <Piece name="fire" />
          </div>
          <ol className="week" aria-label={`Studied on ${data?.week.filter((d) => d.done).length ?? 0} of the last 7 days`}>
            {data?.week.map((d, i) => (
              <li key={d.time} className={`${d.done ? 'on' : ''} ${i === 6 ? 'now' : ''}`}>
                <i />
                {letter(d.time)}
              </li>
            ))}
          </ol>
          <p className="saved" title={detail}>
            <Icon name={title === 'Ready offline' ? 'check' : 'clock'} />
            <b>{title}</b>
          </p>
          {!timer && files.length > 0 && (
            <button className="txt" onClick={() => startTimer('focus')}>
              Focus for 25 minutes
            </button>
          )}
        </div>
        <div className="panel first">
          <Head icon={fresh ? 'lightbulb' : 'target'} title={fresh ? 'First steps' : 'Work on these first'} />
          {run && (
            <div className="todo">
              <Piece name="question" />
              <span>
                <b>{run.title}</b>
                Unfinished quiz, on question {run.at + 1} of {run.questions.length}
              </span>
              <a className="txt" href="#/quiz/run">
                Carry on
              </a>
            </div>
          )}
          {exam && (
            <div className="todo">
              <Piece name="graduation-cap" />
              <span>
                <b>
                  {exam.subject}: {exam.exam.name}
                </b>
                {countdown(exam.daysLeft).replace(/^./, (c) => c.toUpperCase())}
                {exam.today.length ? `. Today: ${exam.today.join(', ')}` : ''}
              </span>
              {exam.today.length > 0 && (
                <button className="txt" onClick={() => void studyToday(exam)}>
                  Study
                </button>
              )}
            </div>
          )}
          {!!data?.mistakes && (
            <div className="todo">
              <Piece name="first-aid-kit" />
              <span>
                <b>{plural(data.mistakes, 'mistake')} to fix</b>
                Right on three different days clears them.
              </span>
              <a className="txt" href="#/mistakes">
                Fix
              </a>
            </div>
          )}
          {unfinished.length ? (
            <>
              <p className="hint">Recall a topic on 3 different days to finish it.</p>
              <TopicList topics={unfinished} />
            </>
          ) : fresh ? (
            <>
              <ol className="starter">
                {['Add a file, or try the sample', 'Take a short quiz on it', 'Review your cards a little each day'].map((step, i) => (
                  <li key={step} className={i === 0 && files.length ? 'done' : ''}>
                    <i>{i === 0 && files.length ? <Icon name="check" /> : i + 1}</i>
                    <span>
                      {step}
                      {i === 0 && files.length > 0 && <span className="sr"> (done)</span>}
                    </span>
                  </li>
                ))}
              </ol>
              <button className="go show-around" onClick={() => startTour()}>
                Show me around
              </button>
            </>
          ) : (
            <div className="nothing">
              <Mascot pose="float" />
              <div>
                <p className="lead">{data ? 'No weak topics right now. A new quiz may find some.' : ''}</p>
                {data && (
                  <a className="txt" href="#/quiz">
                    Find my weak spots
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
        {!!subjects?.length && (
          <div className="subs">
            <div className="subs-top">
              <h2>Subjects</h2>
              {files.length > 0 && (
                <a className="txt" href="#/print">
                  Print a reviewer
                </a>
              )}
            </div>
            <SubjectGrid subjects={subjects} files={files} {...(data && { due: data.due })} />
          </div>
        )}
        {!subjects && (
          <div className="subs">
            <GridLoading />
          </div>
        )}
      </section>
    </>
  )
}
