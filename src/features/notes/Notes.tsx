import { useLiveQuery } from 'dexie-react-hooks'
import { Fragment, useState } from 'react'
import { quizScope } from '../../app/quizStart'
import { go } from '../../app/route'
import { canSpeak, speak, speaking } from '../../app/voice'
import { keyPoints } from '../../core/keyPoints'
import { sentences } from '../../core/text'
import type { Doc, Note } from '../../data/db'
import { listCards, listNotes } from '../../data/study'
import { Marked } from '../../ui/Marked'
import { Points } from '../../ui/Points'
import { CardList } from '../cards/CardList'
import { Piece } from '../../ui/Mascot'
import { kindPieces, plural, unitName } from '../library/labels'
import { ImproveDialog, WritingStatus } from './Improve'
import { NoteDialog } from './NoteDialog'

const lengths = [
  [1, 'Short'],
  [2, 'Standard'],
  [3, 'Detailed'],
] as const

function Point({ note, open, toggle, file, show, edit }: { note: Note; open: boolean; toggle: () => void; file: Doc; show: (n: number) => void; edit: () => void }) {
  const lines = sentences(note.answer)
  return (
    <li>
      <button className="q" aria-expanded={open} onClick={toggle}>
        <span>{note.question}</span>
        <em>Show answer</em>
      </button>
      {open && (
        <div className="ans">
          {lines.length > 1 ? (
            <Points points={lines.map((text) => ({ term: '', text }))} terms={note.terms} />
          ) : (
            <p>
              <Marked text={note.answer} terms={note.terms} />
            </p>
          )}
          {note.part > 0 && (
            <button className="txt" onClick={() => show(note.part)}>
              {unitName(file.unit, note.part)}
            </button>
          )}
          <button className="txt" onClick={edit}>
            Edit
          </button>
        </div>
      )}
    </li>
  )
}

export function Notes({ file, show }: { file: Doc; show: (n: number) => void }) {
  const notes = useLiveQuery(() => listNotes(file.id), [file.id])
  const cards = useLiveQuery(() => listCards({ documentId: file.id }), [file.id])
  const [tab, setTab] = useState<'notes' | 'cards'>('notes')
  const [length, setLength] = useState<1 | 2 | 3>(2)
  const [open, setOpen] = useState<string[]>([])
  const [editing, setEditing] = useState<Note>()
  const [improving, setImproving] = useState(false)
  const shown = notes?.filter((n) => n.level <= length) ?? []
  const talking = speaking.use()
  const allOpen = shown.length > 0 && shown.every((n) => open.includes(n.id))
  const topics = [...new Set(shown.map((n) => n.topic))]
  const gist = keyPoints(file.overview, 3, 1)

  return (
    <article className="notes panel">
      <div className="note-head">
        <span className={`kind ${file.kind}`} aria-hidden="true">
          <Piece name={kindPieces[file.kind]} />
        </span>
        <h1>{file.name}</h1>
        {!!notes?.length && (
          <button
            className="go"
            onClick={() => {
              quizScope.set(`file:${file.id}`)
              go('quiz')
            }}
          >
            Quiz me
          </button>
        )}
      </div>
      {gist.length ? (
        <div className="overview">
          <Points points={gist} />
        </div>
      ) : (
        file.overview && <p className="overview">{file.overview}</p>
      )}
      <WritingStatus file={file} />
      <div className="main-tools">
        <div className="seg main-seg" role="group" aria-label="Show">
          <button aria-pressed={tab === 'notes'} onClick={() => setTab('notes')}>
            Notes
          </button>
          <button aria-pressed={tab === 'cards'} onClick={() => setTab('cards')}>
            Flashcards{cards?.length ? ` (${cards.length})` : ''}
          </button>
        </div>
        <span className="row">
          {!!(notes?.length || cards?.length) && (
            <a aria-label="Print a reviewer" className="txt" href={`#/print/file:${file.id}`}>
              Print
            </a>
          )}
          <button className="txt" onClick={() => setImproving(true)}>
            Improve
          </button>
        </span>
      </div>
      {tab === 'cards' ? (
        <CardList cards={cards} documentId={file.id} categoryId={file.categoryId} study={`cards/file:${file.id}`} />
      ) : notes?.length === 0 ? (
        <p className="lead">There was not enough text here to make notes. You can still read the file and add your own flashcards.</p>
      ) : (
        <>
          <div className="note-tools">
            <div className="seg" role="group" aria-label="Notes length">
              {lengths.map(([n, name]) => (
                <button key={n} aria-pressed={length === n} onClick={() => setLength(n)}>
                  {name}
                </button>
              ))}
            </div>
            {canSpeak && (
              <button className="txt" onClick={() => speak(file.id, shown.flatMap((n) => [n.question, n.answer]))}>
                {talking === file.id ? 'Stop reading' : 'Read aloud'}
              </button>
            )}
            <button className="txt" onClick={() => setOpen(allOpen ? [] : shown.map((n) => n.id))}>
              {allOpen ? 'Cover all answers' : 'Show all answers'}
            </button>
          </div>
          {topics.map((t) => (
            <Fragment key={t}>
              {topics.length > 1 && <h2>{t}</h2>}
              <ol className="qa">
                {shown
                  .filter((n) => n.topic === t)
                  .map((n) => (
                    <Point
                      key={n.id}
                      note={n}
                      file={file}
                      show={show}
                      edit={() => setEditing(n)}
                      open={open.includes(n.id)}
                      toggle={() => setOpen((now) => (now.includes(n.id) ? now.filter((x) => x !== n.id) : [...now, n.id]))}
                    />
                  ))}
              </ol>
            </Fragment>
          ))}
          {notes && notes.length > shown.length && <p className="hint">{plural(notes.length - shown.length, 'more point')} in a longer version.</p>}
        </>
      )}
      {improving && <ImproveDialog file={file} close={() => setImproving(false)} />}
      {editing && <NoteDialog note={editing} close={() => setEditing(undefined)} />}
    </article>
  )
}
