import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { go } from '../../app/route'
import { getCategory } from '../../data/categories'
import { listCards } from '../../data/study'
import { listDocuments } from '../../data/documents'
import { accepted } from '../../core/ingest/types'
import { useSurface } from '../../ui/color'
import { SubjectArt } from '../../ui/Art'
import { Empty } from '../../ui/Empty'
import { Icon } from '../../ui/Icon'
import { Head } from '../../ui/Stage'
import { CardList } from '../cards/CardList'
import { quizScope } from '../../app/quizStart'
import { addTo } from './addTo'
import { Exams } from './Exams'
import { FileList } from './FileList'
import { SubjectDialog } from './SubjectDialog'
import { SubjectFacts } from './SubjectFacts'

export function SubjectPage({ id }: { id: string }) {
  const subject = useLiveQuery(() => getCategory(id), [id])
  const files = useLiveQuery(async () => (await listDocuments()).filter((d) => d.categoryId === id), [id])
  const cards = useLiveQuery(() => listCards({ categoryId: id }), [id])
  const [editing, setEditing] = useState(false)
  const [over, setOver] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const surface = useSurface(subject?.color ?? 'sky')
  if (subject === undefined) return <section className="page" role="status" aria-label="Loading subject" />
  if (!subject)
    return (
      <Empty title="Subject not found" text="It may have been deleted.">
        <a className="go" href="#/library">
          Open library
        </a>
      </Empty>
    )
  return (
    <section className="page">
      <a className="back" href="#/library">
        <Icon name="back" />
        Library
      </a>
      <header className={`banner ${surface.className}`} style={surface.style}>
        <div>
          <h1>{subject.name}</h1>
          <div className="row">
            {!!files?.length && (
              <button
                className="go"
                onClick={() => {
                  quizScope.set(`subject:${id}`)
                  go('quiz')
                }}
              >
                Quiz me on {subject.name}
              </button>
            )}
            {!!cards?.length && (
              <a className="go alt" href={`#/cards/subject:${id}`}>
                Review cards
              </a>
            )}
            {(!!files?.length || !!cards?.length) && (
              <a className="txt" href={`#/print/subject:${id}`}>
                Print a reviewer
              </a>
            )}
            {!!files?.length && (
              <a className="txt" href={`#/map/${id}`}>
                Topic map
              </a>
            )}
            <button className="txt" onClick={() => setEditing(true)}>
              Edit
            </button>
          </div>
        </div>
        <SubjectArt subject={subject} />
      </header>
      <SubjectFacts subject={subject} />
      <div
        className="panel drop-here"
        data-over={over || undefined}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes('Files')) return
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          void addTo(subject, [...e.dataTransfer.files])
        }}
      >
        <div className="panel-top">
          <Head icon="folder-simple" title="Files" />
          <button className="go" onClick={() => input.current?.click()}>
            Add files
          </button>
        </div>
        <input
          ref={input}
          type="file"
          multiple
          hidden
          accept={accepted}
          aria-label={`Files for ${subject.name}`}
          onChange={(e) => {
            void addTo(subject, [...(e.target.files ?? [])])
            e.target.value = ''
          }}
        />
        {files?.length === 0 && <p className="lead">No files yet. Anything you add here stays in {subject.name}.</p>}
        {!!files?.length && <FileList files={files} />}
      </div>
      <Exams subjectId={id} />
      <div className="panel">
        <Head icon="cards" title="Flashcards" />
        <CardList cards={cards} categoryId={id} study={`cards/subject:${id}`} />
      </div>
      {editing && <SubjectDialog subject={subject} close={() => setEditing(false)} deleted={() => go('library')} />}
    </section>
  )
}
