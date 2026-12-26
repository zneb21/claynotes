import { useEffect, useRef, type ReactNode } from 'react'
import { Icon } from '../../ui/Icon'
import { Mascot, Piece, type Pose } from '../../ui/Mascot'
import { AddDemo, CardDemo, ExamDemo, FixDemo, KeepDemo, NoteDemo, PrintDemo, QuizDemo, SortDemo } from './Demos'

type Step = { name: string; piece: string; title: string; text: string; tips: string; pose: Pose; tone: string; demo: ReactNode }

const steps: Step[] = [
  { name: 'Files', piece: 'backpack', title: 'Add your files', text: 'Press Add, then pick your lectures, slides, photos or recordings.', tips: 'Claynotes reads them on this device. Nothing is sent anywhere.', pose: 'wave', tone: 'sky', demo: <AddDemo /> },
  { name: 'Subjects', piece: 'folder-simple', title: 'Sort by subject', text: 'New files are sorted for you. Moving one yourself always wins, and it stays where you put it.', tips: 'You can also open a subject and add files straight into it.', pose: 'peek', tone: 'sand', demo: <SortDemo /> },
  { name: 'Notes', piece: 'book-open', title: 'Study your notes', text: 'Notes are written as questions. Try to answer in your head first, then look.', tips: 'Every answer links back to its page in your file.', pose: 'read', tone: 'sage', demo: <NoteDemo /> },
  { name: 'Quiz', piece: 'question', title: 'Take a quiz', text: 'Pick a subject and how many questions. You get a score and the topics to improve.', tips: 'Say if you were sure or guessing. It shows what you only think you know.', pose: 'cheer', tone: 'pink', demo: <QuizDemo /> },
  { name: 'Flashcards', piece: 'cards', title: 'Flip your cards', text: 'Tap a card to turn it, then say if you knew it.', tips: 'Cards you knew wait longer. The others come back soon.', pose: 'float', tone: 'sky', demo: <CardDemo /> },
  { name: 'Mistakes', piece: 'target', title: 'Fix what you miss', text: 'Missed questions are kept in one place. Being right on three different days clears one.', tips: 'Today always shows what to work on first.', pose: 'oops', tone: 'pink', demo: <FixDemo /> },
  { name: 'Exams', piece: 'graduation-cap', title: 'Plan for an exam', text: 'Open a subject and add the exam date. Its topics are spread over the days you have left.', tips: 'You can add the plan to your calendar too.', pose: 'read', tone: 'sand', demo: <ExamDemo /> },
  { name: 'Print', piece: 'newspaper', title: 'Print a reviewer', text: 'Pick subjects or files and get neat two-column pages with every heading, term and point.', tips: 'Press Print a reviewer in your library, a subject or a file.', pose: 'wave', tone: 'sky', demo: <PrintDemo /> },
  { name: 'Yours', piece: 'palette', title: 'Make it yours', text: 'Choose a look, then put Claynotes on your Home Screen so it opens without internet.', tips: 'Your work is only on this device, so save a backup in Settings now and then.', pose: 'sleep', tone: 'sage', demo: <KeepDemo /> },
]

export function Guide({ step }: { step: number }) {
  const at = Math.min(Math.max(1, Math.trunc(step)), steps.length)
  const { title, text, tips, pose, tone, demo } = steps[at - 1]!
  const list = useRef<HTMLOListElement>(null)
  // On a phone the steps scroll sideways, so the current one is brought into view.
  useEffect(() => {
    const now = list.current?.children[at - 1] as HTMLElement | undefined
    if (list.current && now) list.current.scrollLeft = now.offsetLeft - (list.current.clientWidth - now.offsetWidth) / 2
  }, [at])
  return (
    <section className="page guide">
      <div role="navigation" aria-label="Steps">
        <ol className="trail" ref={list}>
          {steps.map((s, i) => (
            <li key={s.name}>
              <a href={`#/guide/${i + 1}`} aria-current={i + 1 === at ? 'step' : undefined}>
                <i>
                  <Piece name={s.piece} />
                </i>
                {s.name}
              </a>
            </li>
          ))}
        </ol>
      </div>
      <div key={at} className={`stage lesson ${tone}`}>
        <div className="stage-say">
          <p className="kick">
            How to use Claynotes, step {at} of {steps.length}
          </p>
          <h1>{title}</h1>
          <p>{text}</p>
          <p>{tips}</p>
          <Mascot pose={pose} />
        </div>
        <div className="try">{demo}</div>
      </div>
      <div className="turns">
        {at > 1 ? (
          <a className="back" href={`#/guide/${at - 1}`}>
            <Icon name="back" />
            Back
          </a>
        ) : (
          <a className="txt" href="#/today">
            Skip
          </a>
        )}
        <a className="go" href={at < steps.length ? `#/guide/${at + 1}` : '#/today'}>
          {at < steps.length ? `Next: ${steps[at]!.name}` : 'Start studying'}
        </a>
      </div>
    </section>
  )
}
