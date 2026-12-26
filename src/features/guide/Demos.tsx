import { useState } from 'react'
import { adding } from '../../app/adding'
import { trySample } from '../../app/sample'
import type { Card, Kind } from '../../data/db'
import { SubjectArt } from '../../ui/Art'
import { Icon } from '../../ui/Icon'
import { Piece } from '../../ui/Mascot'
import { ThemePicker } from '../../ui/ThemePicker'
import { FlipCard } from '../cards/FlipCard'
import { kindPieces } from '../library/labels'
import { Thumb } from '../print/Thumb'
import { Choices } from '../quiz/Choices'

/** Small working copies of each screen. They only practise the moves and never save anything. */

const KindTile = ({ kind }: { kind: Kind }) => (
  <span className={`kind ${kind}`} aria-hidden="true">
    <Piece name={kindPieces[kind]} />
  </span>
)

const kinds: [Kind, string][] = [['pdf', 'PDF'], ['docx', 'Word'], ['pptx', 'PowerPoint'], ['image', 'Photos and scans'], ['audio', 'Recordings'], ['video', 'Videos']]

export const AddDemo = () => (
  <>
    <p className="tag">What you can add</p>
    <ul className="kinds">
      {kinds.map(([kind, name]) => (
        <li key={kind}>
          <KindTile kind={kind} />
          {name}
        </li>
      ))}
    </ul>
    <div className="row">
      <button className="go" onClick={() => adding.set({ to: '' })}>
        Add files
      </button>
      <button className="txt" onClick={() => void trySample()}>
        Try a sample
      </button>
    </div>
  </>
)

const bins = [
  { id: 'biology', name: 'Biology', color: 'sage', picture: 'leaf' },
  { id: 'history', name: 'History', color: 'sand', picture: 'castle-turret' },
  { id: 'music', name: 'Music', color: 'pink', picture: 'guitar' },
]

export function SortDemo() {
  const [at, setAt] = useState('biology')
  const moved = at !== 'biology'
  return (
    <>
      <p className="tag">Try it: move the file to another subject</p>
      <div className="slip">
        <KindTile kind="pdf" />
        How plants eat.pdf
      </div>
      <div className="bins">
        {bins.map((b) => (
          <button key={b.id} aria-pressed={at === b.id} onClick={() => setAt(b.id)}>
            <SubjectArt subject={b} />
            {b.name}
            {at === b.id && <em>1 file</em>}
          </button>
        ))}
      </div>
      <p className="hint" role="status">
        {moved ? 'Moved by you. Sorting will never change it.' : 'Sorted for you, from the words inside the file.'}
      </p>
    </>
  )
}

export function NoteDemo() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <p className="tag">Try it: answer in your head, then look</p>
      <p className="ask-line">Why do leaves look green?</p>
      {open ? (
        <div className="ans" role="status">
          <p>Chlorophyll takes in red and blue light and reflects most of the green.</p>
          <p className="hint">In your own notes, a button here opens the page it came from.</p>
        </div>
      ) : (
        <p className="hint">Even a wrong guess helps the answer stick.</p>
      )}
      <div className="row">
        <button className={open ? 'txt' : 'go'} onClick={() => setOpen(!open)}>
          {open ? 'Hide the answer' : 'Show the answer'}
        </button>
      </div>
    </>
  )
}

const options = ['Reading the page again', 'Testing yourself', 'Copying the notes', 'Highlighting']

export function QuizDemo() {
  const [picked, setPicked] = useState('')
  const right = picked === options[1]
  return (
    <>
      <p className="tag">Try it: pick an answer</p>
      <p className="ask-line">Which of these usually helps you remember longest?</p>
      <Choices choices={options} picked={picked} pick={setPicked} {...(picked && { answer: options[1]! })} />
      <div className="said-so" role="status">
        {picked ? (
          <>
            <b>{right ? 'Correct!' : 'Not this time'}</b>
            Pulling an answer out of memory makes it easier to find again.
          </>
        ) : (
          <span className="hint">You see the reason after every answer.</span>
        )}
      </div>
      {picked && (
        <div className="row">
          <button className="txt" onClick={() => setPicked('')}>
            Try again
          </button>
        </div>
      )}
    </>
  )
}

const card = { id: 'guide', topic: '', front: 'Raft', back: 'A group of sea otters resting together on the water, often wrapped in kelp.' } as Card
const waits: [string, string][] = [['Still learning', 'Comes back in this session'], ['I knew it', 'Comes back in a few days, then waits longer each time']]

export function CardDemo() {
  const [open, setOpen] = useState(false)
  const [rated, setRated] = useState(-1)
  const flip = () => {
    setOpen(!open)
    setRated(-1)
  }
  return (
    <>
      <p className="tag">{open ? 'Now say if you knew it' : 'Try it: tap the card'}</p>
      <div className="deck">
        <FlipCard card={card} open={open} flip={flip} />
      </div>
      {open ? (
        <div className="rates" role="group" aria-label="Did you know it?">
          {waits.map(([name], i) => (
            <button key={name} className={i ? 'go' : 'go alt'} aria-pressed={rated === i} onClick={() => setRated(i)}>
              {name}
            </button>
          ))}
        </div>
      ) : (
        <div className="row">
          <button className="go" onClick={flip}>
            Show answer
          </button>
        </div>
      )}
      <p className="hint" role="status">
        {rated >= 0 ? `${waits[rated]![1]}.` : ''}
      </p>
    </>
  )
}

export function FixDemo() {
  const [days, setDays] = useState(0)
  return (
    <>
      <p className="tag">Try it: be right on three days</p>
      <p className="ask-line">What does chlorophyll do?</p>
      <div className="three">
        {['Monday', 'Wednesday', 'Saturday'].map((day, i) => (
          <button key={day} aria-pressed={i < days} onClick={() => setDays(i < days ? i : i + 1)}>
            <i>
              <Icon name="check" />
            </i>
            {day}
          </button>
        ))}
      </div>
      <p className="said-so" role="status">
        {days === 3 ? (
          <>
            <b>Cleared!</b>
            It leaves your mistakes, and you really know it.
          </>
        ) : (
          `${3 - days} more ${days === 2 ? 'day' : 'days'} to go. Spacing them out helps you keep it.`
        )}
      </p>
    </>
  )
}

const looks = [['otter', 'Otter', 'Clay headings in the colour of your subject, with its icon and the otter.'], ['simple', 'Simple', 'Plain coloured headings that use less ink.']] as const

export function PrintDemo() {
  const [design, setDesign] = useState<'otter' | 'simple'>('otter')
  return (
    <>
      <p className="tag">Try it: choose a design</p>
      <div className="designs">
        {looks.map(([id, name]) => (
          <button key={id} aria-pressed={design === id} onClick={() => setDesign(id)}>
            <Thumb design={id} color="sage" />
            <b>{name}</b>
          </button>
        ))}
      </div>
      <p className="hint" role="status">
        {looks.find(([id]) => id === design)![2]}
      </p>
    </>
  )
}

const plan: [string, string][] = [['Today', 'Cells, Photosynthesis'], ['Thursday', 'Genetics'], ['Saturday', 'Cells again, Ecology'], ['Monday', 'Weak topics only']]

export const ExamDemo = () => (
  <>
    <p className="tag">An example plan</p>
    <p className="ask-line">Biology midterm, in 7 days</p>
    <dl className="days-plan">
      {plan.map(([day, topics]) => (
        <div key={day}>
          <dt>{day}</dt>
          <dd>{topics}</dd>
        </div>
      ))}
    </dl>
    <div className="row">
      <a className="txt" href="#/library">
        Choose a subject
      </a>
    </div>
  </>
)

export const KeepDemo = () => (
  <>
    <p className="tag">Tap a look to try it</p>
    <ThemePicker />
    <p className="tag">Put it on your iPad</p>
    <ol className="how-to">
      <li>Open Claynotes in Safari and tap Share.</li>
      <li>Choose Add to Home Screen.</li>
      <li>Open it from there and wait for Ready offline.</li>
    </ol>
  </>
)
