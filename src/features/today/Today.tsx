import { useLiveQuery } from 'dexie-react-hooks'
import { adding } from '../../app/adding'
import { backupLater, lastBackup } from '../../app/prefs'
import { useOffline, type Offline } from '../../app/offline'
import { trySample } from '../../app/sample'
import { useRun } from '../../app/quizStart'
import { listCategories } from '../../data/categories'
import { listExamPlans } from '../../data/exams'
import { getProgress, listDue, listMistakes } from '../../data/study'
import { HeroArt } from '../../ui/Art'
import { startTimer, useTimer } from '../../app/timer'
import { countdown, studyToday } from '../library/Exams'
import { plural } from '../library/labels'
import { GridLoading, SubjectGrid } from '../library/SubjectGrid'
import { TopicList } from '../progress/TopicList'

const status: Record<Offline, [string, string]> = {
  saving: ['Saving for offline', 'Keep the app open for a moment.'],
  ready: ['Ready offline', 'Everything you add stays on this device.'],
  failed: ['Needs internet', 'This browser could not save the app. Try opening it in Safari or Chrome.'],
}

const WEEK = 7 * 86_400_000

export function Today() {
  const subjects = useLiveQuery(listCategories)
  const backedUp = lastBackup.use()
  const later = backupLater.use()
  const data = useLiveQuery(async () => {
    const progress = await getProgress()
    const [due, mistakes, exams] = await Promise.all([listDue(), listMistakes(progress), listExamPlans(progress)])
    const { files, topics } = progress
    return { now: Date.now(), files: [...files.values()], due, topics: [...topics.values()], mistakes: mistakes.filter((m) => !m.doneToday).length, exam: exams[0] }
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
  const minutes = Math.max(1, Math.round((due * 20) / 60))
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
              <h1>
                {plural(due, 'card').replace(' ', ' ')} to go
              </h1>
              <p>About {plural(minutes, 'minute')}, starting with the ones you are closest to forgetting.</p>
              <a className="go" href="#/cards/due">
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
        <HeroArt count={due} />
      </div>
      <div className="ink">
        <p className="kick">{run ? 'Unfinished quiz' : 'This device'}</p>
        <p className="big">{run ? run.title : title}</p>
        {run ? (
          <a className="txt" href="#/quiz/run">
            Carry on from question {run.at + 1}
          </a>
        ) : (
          <p>{detail}</p>
        )}
        {!timer && !run && files.length > 0 && (
          <button className="txt" onClick={() => startTimer('focus')}>
            Focus for 25 minutes
          </button>
        )}
      </div>
      <div className="panel first">
        <h2>Work on these first</h2>
        {exam && (
          <div className="todo">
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
        ) : (
          <p className="lead">Topics from your quizzes show up here, weakest first.</p>
        )}
      </div>
      {!!subjects?.length && (
        <div className="subs">
          <h2>Subjects</h2>
          <SubjectGrid subjects={subjects} files={files} />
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
